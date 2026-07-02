-- Create database
CREATE DATABASE subscription_renewal_db;

-- Connect to the database
\c subscription_renewal_db

-- Users table
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  company_name VARCHAR(255),
  role VARCHAR(50) DEFAULT 'user', -- admin, finance, manager, user
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Subscriptions table (MAIN TABLE)
CREATE TABLE subscriptions (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  subscription_id VARCHAR(255) UNIQUE NOT NULL,
  subscription_name VARCHAR(255) NOT NULL,
  product_type VARCHAR(100), -- Teams Pro, Business Standard, etc
  renewal_date DATE NOT NULL,
  license_count INT,
  annual_cost DECIMAL(10, 2),
  monthly_cost DECIMAL(10, 2),
  billing_email VARCHAR(255),
  contact_person VARCHAR(255),
  contact_phone VARCHAR(20),
  po_number VARCHAR(100),
  status VARCHAR(50) DEFAULT 'active', -- active, expiring_soon, expired, renewal_pending
  auto_renew BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Reminder history table
CREATE TABLE reminder_history (
  id SERIAL PRIMARY KEY,
  subscription_id INT REFERENCES subscriptions(id) ON DELETE CASCADE,
  reminder_type VARCHAR(100), -- 90days, 60days, 30days, 14days, 7days, expired
  reminder_date TIMESTAMP NOT NULL,
  delivery_channel VARCHAR(50), -- email, teams, sms, dashboard
  status VARCHAR(50), -- sent, failed, pending
  error_message TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Invoices table
CREATE TABLE invoices (
  id SERIAL PRIMARY KEY,
  subscription_id INT REFERENCES subscriptions(id) ON DELETE CASCADE,
  invoice_number VARCHAR(50) UNIQUE NOT NULL,
  generated_date DATE NOT NULL,
  due_date DATE,
  total_amount DECIMAL(10, 2),
  currency VARCHAR(10) DEFAULT 'INR',
  pdf_file_path VARCHAR(500),
  sent_to_email VARCHAR(255),
  sent_at TIMESTAMP,
  status VARCHAR(50) DEFAULT 'generated', -- generated, sent, paid, overdue
  payment_status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Notification settings table
CREATE TABLE notification_settings (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  remind_90_days BOOLEAN DEFAULT TRUE,
  remind_60_days BOOLEAN DEFAULT TRUE,
  remind_30_days BOOLEAN DEFAULT TRUE,
  remind_14_days BOOLEAN DEFAULT TRUE,
  remind_7_days BOOLEAN DEFAULT TRUE,
  channel_email BOOLEAN DEFAULT TRUE,
  channel_teams BOOLEAN DEFAULT FALSE,
  channel_sms BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_renewal_date ON subscriptions(renewal_date);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_reminder_history_subscription_id ON reminder_history(subscription_id);
CREATE INDEX idx_invoices_subscription_id ON invoices(subscription_id);