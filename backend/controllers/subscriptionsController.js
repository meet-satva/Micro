const Joi = require('joi');

const subscriptionSchema = Joi.object({
  subscription_name: Joi.string().required(),
  product_type: Joi.string().required(),
  renewal_date: Joi.date().required(),
  license_count: Joi.number().integer(),
  annual_cost: Joi.number().precision(2),
  monthly_cost: Joi.number().precision(2),
  billing_email: Joi.string().email().required(),
  contact_person: Joi.string(),
  contact_phone: Joi.string(),
  po_number: Joi.string(),
  auto_renew: Joi.boolean().default(true),
  notes: Joi.string()
});

// Get all subscriptions
exports.getSubscriptions = async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await global.db.query(`
      SELECT 
        s.*,
        CAST(EXTRACT(DAY FROM s.renewal_date - NOW()) AS INTEGER) as days_until_renewal,
        CASE 
          WHEN EXTRACT(DAY FROM s.renewal_date - NOW()) < 0 THEN 'expired'
          WHEN EXTRACT(DAY FROM s.renewal_date - NOW()) <= 7 THEN 'critical'
          WHEN EXTRACT(DAY FROM s.renewal_date - NOW()) <= 30 THEN 'warning'
          ELSE 'active'
        END as renewal_status
      FROM subscriptions s
      WHERE s.user_id = $1
      ORDER BY s.renewal_date ASC
    `, [userId]);

    res.json({
      count: result.rows.length,
      subscriptions: result.rows
    });
  } catch (err) {
    global.logger.error(`Error fetching subscriptions: ${err.message}`);
    res.status(500).json({ error: 'Failed to fetch subscriptions' });
  }
};

// Get single subscription
exports.getSubscription = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const result = await global.db.query(`
      SELECT 
        s.*,
        CAST(EXTRACT(DAY FROM s.renewal_date - NOW()) AS INTEGER) as days_until_renewal
      FROM subscriptions s
      WHERE s.id = $1 AND s.user_id = $2
    `, [id, userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch subscription' });
  }
};

// Create subscription
exports.createSubscription = async (req, res) => {
  try {
    const { error, value } = subscriptionSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const userId = req.user.userId;
    const {
      subscription_name,
      product_type,
      renewal_date,
      license_count,
      annual_cost,
      monthly_cost,
      billing_email,
      contact_person,
      contact_phone,
      po_number,
      auto_renew,
      notes
    } = value;

    // Generate unique subscription ID
    const subscription_id = `SUB-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const result = await global.db.query(`
      INSERT INTO subscriptions (
        user_id, subscription_id, subscription_name, product_type,
        renewal_date, license_count, annual_cost, monthly_cost,
        billing_email, contact_person, contact_phone, po_number,
        auto_renew, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING *
    `, [
      userId, subscription_id, subscription_name, product_type,
      renewal_date, license_count, annual_cost, monthly_cost,
      billing_email, contact_person, contact_phone, po_number,
      auto_renew, notes
    ]);

    res.status(201).json({
      message: 'Subscription created successfully',
      subscription: result.rows[0]
    });

    global.logger.info(`Subscription created: ${subscription_id} for user ${userId}`);
  } catch (err) {
    global.logger.error(`Error creating subscription: ${err.message}`);
    res.status(500).json({ error: 'Failed to create subscription' });
  }
};

// Update subscription
exports.updateSubscription = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;
    const { error, value } = subscriptionSchema.validate(req.body, { allowUnknown: true });
    
    if (error) return res.status(400).json({ error: error.details[0].message });

    // Verify ownership
    const checkResult = await global.db.query(
      'SELECT * FROM subscriptions WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    // Build dynamic update query
    const fields = [];
    const values = [];
    let paramCount = 1;

    for (const [key, val] of Object.entries(value)) {
      fields.push(`${key} = $${paramCount}`);
      values.push(val);
      paramCount++;
    }

    fields.push(`updated_at = NOW()`);
    values.push(id, userId);

    const result = await global.db.query(`
      UPDATE subscriptions 
      SET ${fields.join(', ')}
      WHERE id = $${paramCount} AND user_id = $${paramCount + 1}
      RETURNING *
    `, values);

    res.json({
      message: 'Subscription updated successfully',
      subscription: result.rows[0]
    });

    global.logger.info(`Subscription updated: ${id}`);
  } catch (err) {
    global.logger.error(`Error updating subscription: ${err.message}`);
    res.status(500).json({ error: 'Failed to update subscription' });
  }
};

// Delete subscription
exports.deleteSubscription = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const result = await global.db.query(
      'DELETE FROM subscriptions WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    res.json({ message: 'Subscription deleted successfully' });

    global.logger.info(`Subscription deleted: ${id}`);
  } catch (err) {
    global.logger.error(`Error deleting subscription: ${err.message}`);
    res.status(500).json({ error: 'Failed to delete subscription' });
  }
};