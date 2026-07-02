import React, { useState, useEffect } from 'react';
import axios from 'axios';

const SubscriptionsList = () => {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const fetchSubscriptions = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/subscriptions', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSubscriptions(response.data.subscriptions);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load subscriptions');
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this subscription?')) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(`http://localhost:5000/api/subscriptions/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSubscriptions(subscriptions.filter(s => s.id !== id));
      } catch (err) {
        alert('Failed to delete subscription');
      }
    }
  };

  const filteredSubscriptions = subscriptions.filter(sub => {
    if (filter === 'all') return true;
    return sub.renewal_status === filter;
  });

  if (loading) return <div className="loading">Loading subscriptions...</div>;
  if (error) return <div className="error">Error: {error}</div>;

  return (
    <div className="subscriptions-list">
      <h1>📦 My Subscriptions</h1>

      <div className="filter-controls">
        <button 
          className={filter === 'all' ? 'active' : ''}
          onClick={() => setFilter('all')}
        >
          All ({subscriptions.length})
        </button>
        <button 
          className={filter === 'active' ? 'active' : ''}
          onClick={() => setFilter('active')}
        >
          Active
        </button>
        <button 
          className={filter === 'warning' ? 'active' : ''}
          onClick={() => setFilter('warning')}
        >
          ⚠️ Warning (≤30 days)
        </button>
        <button 
          className={filter === 'critical' ? 'active' : ''}
          onClick={() => setFilter('critical')}
        >
          🚨 Critical (≤7 days)
        </button>
        <button 
          className={filter === 'expired' ? 'active' : ''}
          onClick={() => setFilter('expired')}
        >
          ⛔ Expired
        </button>
      </div>

      {filteredSubscriptions.length === 0 ? (
        <div className="empty-state">
          <p>No subscriptions found in this category</p>
        </div>
      ) : (
        <div className="subscriptions-grid">
          {filteredSubscriptions.map((sub) => (
            <div key={sub.id} className={`subscription-card ${sub.renewal_status}`}>
              <div className="card-header">
                <h3>{sub.product_type}</h3>
                <span className={`badge ${sub.renewal_status}`}>
                  {sub.days_until_renewal > 0 ? `${sub.days_until_renewal} days` : 'Expired'}
                </span>
              </div>

              <div className="card-body">
                <p><strong>Subscription Name:</strong> {sub.subscription_name}</p>
                <p><strong>Licenses:</strong> {sub.license_count}</p>
                <p><strong>Annual Cost:</strong> ₹{sub.annual_cost?.toLocaleString()}</p>
                <p><strong>Monthly Cost:</strong> ₹{sub.monthly_cost?.toLocaleString()}</p>
                <p><strong>Renewal Date:</strong> {new Date(sub.renewal_date).toLocaleDateString()}</p>
                <p><strong>Billing Email:</strong> {sub.billing_email}</p>
                {sub.contact_person && <p><strong>Contact:</strong> {sub.contact_person}</p>}
                {sub.po_number && <p><strong>PO Number:</strong> {sub.po_number}</p>}
              </div>

              <div className="card-actions">
                <button className="btn-primary">Edit</button>
                <button className="btn-secondary" onClick={() => handleDelete(sub.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SubscriptionsList;