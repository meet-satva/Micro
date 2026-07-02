const cron = require('node-cron');
const { sendEmailReminder, generateInvoicePDF, sendInvoiceEmail } = require('../services/reminderService');

// Main scheduler function
async function checkSubscriptionsAndSendReminders() {
  try {
    global.logger.info('Starting subscription check...');

    // Get all active subscriptions
    const result = await global.db.query(`
      SELECT 
        s.*,
        CAST(EXTRACT(DAY FROM s.renewal_date - NOW()) AS INTEGER) as days_until_renewal,
        ns.remind_90_days, ns.remind_60_days, ns.remind_30_days, 
        ns.remind_14_days, ns.remind_7_days,
        ns.channel_email, ns.channel_sms
      FROM subscriptions s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN notification_settings ns ON u.id = ns.user_id
      WHERE s.status = 'active'
      ORDER BY s.renewal_date ASC
    `);

    const subscriptions = result.rows;
    global.logger.info(`Found ${subscriptions.length} active subscriptions to check`);

    for (const subscription of subscriptions) {
      const daysUntilRenewal = subscription.days_until_renewal;

      // Check if reminder was already sent today
      const reminderCheckResult = await global.db.query(`
        SELECT * FROM reminder_history 
        WHERE subscription_id = $1 
        AND DATE(reminder_date) = CURRENT_DATE
        LIMIT 1
      `, [subscription.id]);

      if (reminderCheckResult.rows.length > 0) {
        global.logger.info(`Reminder already sent for subscription ${subscription.id} today, skipping...`);
        continue;
      }

      // Determine which reminder to send based on days remaining
      let reminderType = null;
      let shouldSendReminder = false;

      if (daysUntilRenewal === 90 && subscription.remind_90_days) {
        reminderType = 'reminder90';
        shouldSendReminder = true;
      } else if (daysUuntilRenewal === 60 && subscription.remind_60_days) {
        reminderType = 'reminder60';
        shouldSendReminder = true;
      } else if (daysUntilRenewal === 30 && subscription.remind_30_days) {
        reminderType = 'reminder30';
        shouldSendReminder = true;
        // Also generate and send invoice
        try {
          const { fileName, filePath, invoiceNumber } = await generateInvoicePDF(subscription);
          await sendInvoiceEmail(subscription, filePath);

          // Save invoice to database
          await global.db.query(`
            INSERT INTO invoices (subscription_id, invoice_number, generated_date, total_amount, sent_to_email, sent_at, pdf_file_path)
            VALUES ($1, $2, CURRENT_DATE, $3, $4, NOW(), $5)
          `, [subscription.id, invoiceNumber, subscription.annual_cost, subscription.billing_email, filePath]);

          global.logger.info(`Invoice generated and sent: ${invoiceNumber}`);
        } catch (err) {
          global.logger.error(`Error generating/sending invoice: ${err.message}`);
        }
      } else if (daysUntilRenewal === 14 && subscription.remind_14_days) {
        reminderType = 'reminder14';
        shouldSendReminder = true;
      } else if (daysUntilRenewal === 7 && subscription.remind_7_days) {
        reminderType = 'reminder7';
        shouldSendReminder = true;
      } else if (daysUntilRenewal <= 0) {
        // Subscription has expired
        reminderType = 'expired';
        shouldSendReminder = true;

        // Update subscription status to expired
        await global.db.query(`
          UPDATE subscriptions SET status = 'expired' WHERE id = $1
        `, [subscription.id]);
      } else if (daysUntilRenewal < 0 && Math.abs(daysUntilRenewal) % 3 === 0) {
        // Send reminder every 3 days after expiry
        reminderType = 'expired';
        shouldSendReminder = true;
      }

      // Send reminder if applicable
      if (shouldSendReminder && subscription.channel_email) {
        try {
          await sendEmailReminder(subscription, reminderType);
          global.logger.info(`Reminder sent for subscription ${subscription.id}: ${reminderType}`);
        } catch (err) {
          global.logger.error(`Failed to send reminder: ${err.message}`);
        }
      }
    }

    global.logger.info('Subscription check completed');

    // Send daily summary to admin
    await sendAdminSummary();
  } catch (err) {
    global.logger.error(`Error in subscription scheduler: ${err.message}`);
  }
}

// Send daily admin summary
async function sendAdminSummary() {
  try {
    const result = await global.db.query(`
      SELECT 
        COUNT(*) as total_subscriptions,
        SUM(CASE WHEN EXTRACT(DAY FROM renewal_date - NOW()) > 0 THEN 1 ELSE 0 END) as active_count,
        SUM(CASE WHEN EXTRACT(DAY FROM renewal_date - NOW()) <= 0 THEN 1 ELSE 0 END) as expired_count,
        SUM(CASE WHEN EXTRACT(DAY FROM renewal_date - NOW()) <= 30 AND EXTRACT(DAY FROM renewal_date - NOW()) > 0 THEN 1 ELSE 0 END) as expiring_soon_count,
        SUM(annual_cost) as total_annual_cost
      FROM subscriptions
      WHERE status = 'active'
    `);

    const stats = result.rows[0];

    const summaryEmail = `
      <h2>📊 Daily Subscription Management Summary</h2>
      <p>Date: ${new Date().toLocaleDateString()}</p>
      <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px;">
        <p><strong>Total Subscriptions:</strong> ${stats.total_subscriptions}</p>
        <p><strong>Active:</strong> ${stats.active_count}</p>
        <p><strong>Expiring Soon (≤30 days):</strong> ${stats.expiring_soon_count}</p>
        <p><strong>Expired:</strong> ${stats.expired_count}</p>
        <p><strong>Total Annual Cost:</strong> ₹${stats.total_annual_cost?.toLocaleString()}</p>
      </div>
      <p>Login to the portal for detailed information.</p>
    `;

    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });

    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: process.env.ADMIN_EMAIL,
      subject: `Daily Subscription Summary - ${new Date().toLocaleDateString()}`,
      html: summaryEmail
    });

    global.logger.info('Admin summary email sent');
  } catch (err) {
    global.logger.error(`Error sending admin summary: ${err.message}`);
  }
}

// Schedule the job to run every day at 8:00 AM
cron.schedule('0 8 * * *', () => {
  global.logger.info('Cron job triggered: checkSubscriptionsAndSendReminders');
  checkSubscriptionsAndSendReminders();
});

// Also run it immediately on server start
checkSubscriptionsAndSendReminders();

global.logger.info('Subscription scheduler initialized - runs daily at 8:00 AM');

module.exports = {
  checkSubscriptionsAndSendReminders,
  sendAdminSummary
};
