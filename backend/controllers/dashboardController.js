exports.getDashboardStats = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Get all stats
    const statsResult = await global.db.query(`
      SELECT 
        COUNT(*) as total_subscriptions,
        SUM(CASE WHEN EXTRACT(DAY FROM renewal_date - NOW()) > 0 THEN 1 ELSE 0 END) as active_count,
        SUM(CASE WHEN EXTRACT(DAY FROM renewal_date - NOW()) <= 0 THEN 1 ELSE 0 END) as expired_count,
        SUM(CASE WHEN EXTRACT(DAY FROM renewal_date - NOW()) <= 30 AND EXTRACT(DAY FROM renewal_date - NOW()) > 0 THEN 1 ELSE 0 END) as expiring_soon_count,
        SUM(annual_cost) as total_annual_cost,
        AVG(EXTRACT(DAY FROM renewal_date - NOW())) as avg_days_to_renewal
      FROM subscriptions
      WHERE user_id = $1
    `, [userId]);

    const stats = statsResult.rows[0];

    // Get upcoming renewals
    const upcomingResult = await global.db.query(`
      SELECT 
        id, subscription_name, product_type, renewal_date,
        CAST(EXTRACT(DAY FROM renewal_date - NOW()) AS INTEGER) as days_until_renewal,
        annual_cost, license_count
      FROM subscriptions
      WHERE user_id = $1 AND EXTRACT(DAY FROM renewal_date - NOW()) > 0
      ORDER BY renewal_date ASC
      LIMIT 5
    `, [userId]);

    // Get recent invoices
    const invoicesResult = await global.db.query(`
      SELECT 
        i.id, i.invoice_number, i.generated_date, i.total_amount,
        s.subscription_name, s.product_type
      FROM invoices i
      JOIN subscriptions s ON i.subscription_id = s.id
      WHERE s.user_id = $1
      ORDER BY i.generated_date DESC
      LIMIT 10
    `, [userId]);

    // Get cost breakdown by product
    const costResult = await global.db.query(`
      SELECT 
        product_type,
        COUNT(*) as count,
        SUM(annual_cost) as total_cost
      FROM subscriptions
      WHERE user_id = $1
      GROUP BY product_type
      ORDER BY total_cost DESC
    `, [userId]);

    res.json({
      stats: {
        total_subscriptions: parseInt(stats.total_subscriptions) || 0,
        active_count: parseInt(stats.active_count) || 0,
        expired_count: parseInt(stats.expired_count) || 0,
        expiring_soon_count: parseInt(stats.expiring_soon_count) || 0,
        total_annual_cost: parseFloat(stats.total_annual_cost) || 0,
        avg_days_to_renewal: parseInt(stats.avg_days_to_renewal) || 0
      },
      upcoming_renewals: upcomingResult.rows,
      recent_invoices: invoicesResult.rows,
      cost_by_product: costResult.rows
    });
  } catch (err) {
    global.logger.error(`Error fetching dashboard stats: ${err.message}`);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
};