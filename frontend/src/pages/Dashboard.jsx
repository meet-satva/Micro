import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/dashboard/stats', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard');
      setLoading(false);
    }
  };

  if (loading) return <div className="loading">Loading dashboard...</div>;
  if (error) return <div className="error">Error: {error}</div>;
  if (!stats) return <div>No data available</div>;

  const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff7c7c', '#8dd1e1'];

  return (
    <div className="dashboard">
      <h1>📊 Subscription Management Dashboard</h1>

      {/* Key Metrics */}
      <div className="metrics-grid">
        <div className="metric-card">
          <h3>Total Subscriptions</h3>
          <p className="metric-value">{stats.stats.total_subscriptions}</p>
        </div>
        <div className="metric-card active">
          <h3>Active</h3>
          <p className="metric-value">{stats.stats.active_count}</p>
        </div>
        <div className="metric-card warning">
          <h3>Expiring Soon (≤30 days)</h3>
          <p className="metric-value">{stats.stats.expiring_soon_count}</p>
        </div>
        <div className="metric-card expired">
          <h3>Expired</h3>
          <p className="metric-value">{stats.stats.expired_count}</p>
        </div>
        <div className="metric-card cost">
          <h3>Total Annual Cost</h3>
          <p className="metric-value">₹{stats.stats.total_annual_cost?.toLocaleString()}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="charts-container">
        <div className="chart-box">
          <h3>Cost Breakdown by Product</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={stats.cost_by_product}
                dataKey="total_cost"
                nameKey="product_type"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label
              >
                {stats.cost_by_product.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `₹${value?.toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Upcoming Renewals */}
      <div className="upcoming-section">
        <h3>📅 Upcoming Renewals (Next 5)</h3>
        {stats.upcoming_renewals && stats.upcoming_renewals.length > 0 ? (
          <table className="renewals-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Licenses</th>
                <th>Annual Cost</th>
                <th>Renewal Date</th>
                <th>Days Remaining</th>
              </tr>
            </thead>
            <tbody>
              {stats.upcoming_renewals.map((renewal) => (
                <tr key={renewal.id}>
                  <td><strong>{renewal.product_type}</strong></td>
                  <td>{renewal.license_count}</td>
                  <td>₹{renewal.annual_cost?.toLocaleString()}</td>
                  <td>{new Date(renewal.renewal_date).toLocaleDateString()}</td>
                  <td>
                    <span className={`badge ${renewal.days_until_renewal <= 30 ? 'warning' : 'active'}`}>
                      {renewal.days_until_renewal} days
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No upcoming renewals</p>
        )}
      </div>

      {/* Recent Invoices */}
      <div className="invoices-section">
        <h3>📄 Recent Invoices</h3>
        {stats.recent_invoices && stats.recent_invoices.length > 0 ? (
          <table className="invoices-table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Product</th>
                <th>Amount</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent_invoices.slice(0, 5).map((invoice) => (
                <tr key={invoice.id}>
                  <td><strong>{invoice.invoice_number}</strong></td>
                  <td>{invoice.product_type}</td>
                  <td>₹{invoice.total_amount?.toLocaleString()}</td>
                  <td>{new Date(invoice.generated_date).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No invoices yet</p>
        )}
      </div>
    </div>
  );
};

export default Dashboard;