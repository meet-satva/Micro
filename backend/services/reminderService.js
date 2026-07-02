const nodemailer = require('nodemailer');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Email configuration
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

// Email templates
const emailTemplates = {
  reminder90: (subscription) => `
    <h2>🔔 Subscription Renewal Reminder - 90 Days</h2>
    <p>Hello,</p>
    <p>Your Microsoft Teams subscription will renew in <strong>90 days</strong>.</p>
    <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px;">
      <p><strong>Subscription Details:</strong></p>
      <p>📦 Product: ${subscription.product_type}</p>
      <p>📅 Renewal Date: ${new Date(subscription.renewal_date).toLocaleDateString()}</p>
      <p>👥 Licenses: ${subscription.license_count}</p>
      <p>💰 Annual Cost: ₹${subscription.annual_cost?.toLocaleString()}</p>
    </div>
    <p style="margin-top: 20px;">Start preparing for renewal and budget allocation.</p>
    <p>Best regards,<br>Subscription Management System</p>
  `,
  
  reminder30: (subscription) => `
    <h2>⚠️ Subscription Renewal Reminder - 30 Days</h2>
    <p>Hello,</p>
    <p>Your Microsoft Teams subscription will renew in <strong>30 days</strong>.</p>
    <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; border-left: 4px solid #ff9800;">
      <p><strong>Action Required Soon:</strong></p>
      <p>📦 Product: ${subscription.product_type}</p>
      <p>📅 Renewal Date: ${new Date(subscription.renewal_date).toLocaleDateString()}</p>
      <p>👥 Licenses: ${subscription.license_count}</p>
      <p>💰 Annual Cost: ₹${subscription.annual_cost?.toLocaleString()}</p>
    </div>
    <p style="margin-top: 20px;">Please review and approve the renewal with your manager.</p>
    <p>Best regards,<br>Subscription Management System</p>
  `,
  
  reminder7: (subscription) => `
    <h2>🚨 URGENT: Subscription Renewal - 7 Days Remaining</h2>
    <p>Hello,</p>
    <p><strong style="color: red;">Your subscription renews in just 7 days!</strong></p>
    <div style="background-color: #f8d7da; padding: 15px; border-radius: 5px; border-left: 4px solid #dc3545;">
      <p><strong>CRITICAL - ACTION REQUIRED:</strong></p>
      <p>📦 Product: ${subscription.product_type}</p>
      <p>📅 Renewal Date: ${new Date(subscription.renewal_date).toLocaleDateString()}</p>
      <p>👥 Licenses: ${subscription.license_count}</p>
      <p>💰 Annual Cost: ₹${subscription.annual_cost?.toLocaleString()}</p>
      <p style="color: red;"><strong>Contact billing team immediately to process renewal.</strong></p>
    </div>
    <p style="margin-top: 20px;">Best regards,<br>Subscription Management System</p>
  `,

  expired: (subscription) => `
    <h2>⛔ Subscription EXPIRED</h2>
    <p>Hello,</p>
    <p><strong style="color: red;">Your Microsoft Teams subscription has expired!</strong></p>
    <div style="background-color: #f8d7da; padding: 15px; border-radius: 5px; border-left: 4px solid #dc3545;">
      <p><strong>IMMEDIATE ACTION REQUIRED:</strong></p>
      <p>📦 Product: ${subscription.product_type}</p>
      <p>📅 Expiry Date: ${new Date(subscription.renewal_date).toLocaleDateString()}</p>
      <p style="color: red;"><strong>Service may be interrupted. Contact admin immediately.</strong></p>
    </div>
    <p style="margin-top: 20px;">Best regards,<br>Subscription Management System</p>
  `
};

// Send email reminder
exports.sendEmailReminder = async (subscription, reminderType) => {
  try {
    const template = emailTemplates[reminderType];
    if (!template) throw new Error(`Unknown reminder type: ${reminderType}`);

    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: subscription.billing_email,
      cc: process.env.ADMIN_EMAIL,
      subject: `Subscription Renewal Reminder - ${subscription.product_type}`,
      html: template(subscription)
    };

    await transporter.sendMail(mailOptions);

    // Log in database
    await global.db.query(`
      INSERT INTO reminder_history (subscription_id, reminder_type, reminder_date, delivery_channel, status)
      VALUES ($1, $2, NOW(), 'email', 'sent')
    `, [subscription.id, reminderType]);

    global.logger.info(`Email reminder sent: ${subscription.id} - ${reminderType}`);
    return { success: true, message: 'Email sent successfully' };
  } catch (err) {
    global.logger.error(`Error sending email reminder: ${err.message}`);

    // Log failure
    await global.db.query(`
      INSERT INTO reminder_history (subscription_id, reminder_type, reminder_date, delivery_channel, status, error_message)
      VALUES ($1, $2, NOW(), 'email', 'failed', $3)
    `, [subscription.id, reminderType, err.message]);

    throw err;
  }
};

// Generate PDF invoice
exports.generateInvoicePDF = async (subscription) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument();
      const invoiceNumber = `INV-${Date.now()}`;
      const fileName = `invoice-${invoiceNumber}.pdf`;
      const filePath = path.join(__dirname, '../invoices', fileName);

      // Create invoices directory if it doesn't exist
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const stream = fs.createWriteStream(filePath);

      doc.on('finish', () => {
        resolve({ fileName, filePath, invoiceNumber });
      });

      doc.on('error', reject);
      doc.pipe(stream);

      // Header
      doc.fontSize(20).font('Helvetica-Bold').text(process.env.COMPANY_NAME, 50, 50);
      doc.fontSize(10).font('Helvetica').text('INVOICE', 450, 60);
      doc.fontSize(12).font('Helvetica-Bold').text(invoiceNumber, 450, 80);

      // Invoice details
      doc.fontSize(10).text(`Invoice Date: ${new Date().toLocaleDateString()}`, 50, 120);
      doc.text(`Due Date: ${new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString()}`, 50, 135);

      // Bill to
      doc.fontSize(12).font('Helvetica-Bold').text('BILL TO:', 50, 160);
      doc.fontSize(10).font('Helvetica').text(subscription.contact_person || 'Billing Contact', 50, 180);
      doc.text(subscription.billing_email, 50, 195);
      doc.text(subscription.contact_phone || 'N/A', 50, 210);

      // Line items
      doc.fontSize(12).font('Helvetica-Bold').text('LINE ITEMS', 50, 250);
      
      const itemStartY = 275;
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text('Description', 50, itemStartY);
      doc.text('Quantity', 300, itemStartY);
      doc.text('Unit Price', 380, itemStartY);
      doc.text('Total', 470, itemStartY);

      doc.moveTo(50, itemStartY + 15).lineTo(520, itemStartY + 15).stroke();

      doc.font('Helvetica');
      const description = `${subscription.product_type} - ${subscription.license_count} Licenses (Annual)`;
      doc.text(description, 50, itemStartY + 25);
      doc.text('1', 300, itemStartY + 25);
      doc.text(`₹${subscription.annual_cost?.toLocaleString()}`, 380, itemStartY + 25);
      doc.text(`₹${subscription.annual_cost?.toLocaleString()}`, 470, itemStartY + 25);

      // Summary
      const summaryY = itemStartY + 60;
      doc.moveTo(50, summaryY).lineTo(520, summaryY).stroke();
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text('TOTAL:', 400, summaryY + 10);
      doc.text(`₹${subscription.annual_cost?.toLocaleString()}`, 470, summaryY + 10);

      // Footer
      doc.fontSize(9).font('Helvetica').text(
        'This is an automated invoice. Thank you for your business!',
        50,
        doc.page.height - 50
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

// Send invoice email
exports.sendInvoiceEmail = async (subscription, invoicePath) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: subscription.billing_email,
      cc: process.env.ADMIN_EMAIL,
      subject: `Invoice - ${subscription.product_type} Subscription Renewal`,
      html: `
        <h2>Invoice for ${subscription.product_type}</h2>
        <p>Dear ${subscription.contact_person || 'Valued Customer'},</p>
        <p>Please find attached the invoice for your Microsoft Teams subscription renewal.</p>
        <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px;">
          <p><strong>Subscription Details:</strong></p>
          <p>Product: ${subscription.product_type}</p>
          <p>Licenses: ${subscription.license_count}</p>
          <p>Annual Cost: ₹${subscription.annual_cost?.toLocaleString()}</p>
          <p>Renewal Date: ${new Date(subscription.renewal_date).toLocaleDateString()}</p>
          ${subscription.po_number ? `<p>PO Number: ${subscription.po_number}</p>` : ''}
        </div>
        <p style="margin-top: 20px;">If you have any questions, please contact our billing team.</p>
        <p>Best regards,<br>${process.env.COMPANY_NAME}</p>
      `,
      attachments: [
        {
          filename: path.basename(invoicePath),
          path: invoicePath
        }
      ]
    };

    await transporter.sendMail(mailOptions);

    global.logger.info(`Invoice sent: ${subscription.id}`);
    return { success: true, message: 'Invoice sent successfully' };
  } catch (err) {
    global.logger.error(`Error sending invoice: ${err.message}`);
    throw err;
  }
};