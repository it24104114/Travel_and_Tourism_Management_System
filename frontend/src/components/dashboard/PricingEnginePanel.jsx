import { useState } from 'react';

const PricingEnginePanel = () => {
    const [rules, setRules] = useState([
        { id: 1, name: 'Platinum Member Exclusive', discount: 25, audience: 'Platinum', active: true },
        { id: 2, name: 'Gold Member Perks', discount: 15, audience: 'Gold', active: true },
        { id: 3, name: 'New Member Welcome', discount: 10, audience: 'New Members', active: true },
        { id: 4, name: 'Winter Holiday Special', discount: 20, audience: 'All Members', active: false },
        { id: 5, name: 'Summer Season Peak', discount: -15, audience: 'All Members', active: true } // Negative discount = percentage increase
    ]);
    const [isAddingRule, setIsAddingRule] = useState(false);

    const toggleRule = (id) => {
        setRules(rules.map(rule => rule.id === id ? { ...rule, active: !rule.active } : rule));
    };

    const handleAddRuleSubmit = (e) => {
        e.preventDefault();
        // Mock save implementation
        alert('New rule added successfully!');
        setIsAddingRule(false);
    };

    if (isAddingRule) {
        return (
            <div>
                <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <h2 className="panel-title">Add New Pricing Rule</h2>
                    <button className="btn btn-outline btn-sm" onClick={() => setIsAddingRule(false)}>
                        &larr; Back to Rules
                    </button>
                </div>

                <div style={{ background: '#fff', borderRadius: '12px', padding: '30px', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
                    <form onSubmit={handleAddRuleSubmit}>
                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-light)', fontWeight: '500' }}>Rule Name</label>
                            <input type="text" required placeholder="e.g. Winter Holiday Special" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-light)', fontWeight: '500' }}>Target Audience</label>
                                <select style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff' }}>
                                    <option value="All Members">All Members</option>
                                    <option value="New Members">New Members</option>
                                    <option value="Bronze">Bronze Tier</option>
                                    <option value="Silver">Silver Tier</option>
                                    <option value="Gold">Gold Tier</option>
                                    <option value="Platinum">Platinum Tier</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-light)', fontWeight: '500' }}>Adjustment Type</label>
                                <select style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff' }}>
                                    <option value="discount">Discount (-)</option>
                                    <option value="surge">Surge (+)</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-light)', fontWeight: '500' }}>Percentage (%)</label>
                                <input type="number" required min="1" max="100" placeholder="10" style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                            </div>
                        </div>

                        <div style={{ marginBottom: '30px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-light)', fontWeight: '500' }}>Conditions (Optional)</label>
                            <textarea placeholder="Apply to all properties..." style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', minHeight: '100px', resize: 'vertical' }}></textarea>
                        </div>

                        <div style={{ display: 'flex', gap: '15px' }}>
                            <button type="submit" className="btn btn-primary" style={{ padding: '12px 24px' }}>Save Rule</button>
                            <button type="button" className="btn btn-outline" onClick={() => setIsAddingRule(false)} style={{ padding: '12px 24px', border: '1px solid #cbd5e1', color: '#64748b' }}>Cancel</button>
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div>
            <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 className="panel-title">Dynamic Pricing Engine</h2>
                <button className="btn btn-primary btn-sm" onClick={() => setIsAddingRule(true)}>+ Add Rule</button>
            </div>

            <p style={{ color: 'var(--text-light)', marginBottom: '30px' }}>
                Configure platform-wide pricing rules to dynamically adjust rates for travel packages and rides based on conditions.
            </p>

            <div style={{ background: '#fff', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <tr>
                            <th style={{ padding: '15px 20px', textAlign: 'left', color: 'var(--text-light)', fontWeight: '600' }}>Rule Name</th>
                            <th style={{ padding: '15px 20px', textAlign: 'left', color: 'var(--text-light)', fontWeight: '600' }}>Target Audience</th>
                            <th style={{ padding: '15px 20px', textAlign: 'left', color: 'var(--text-light)', fontWeight: '600' }}>Rate Adjustment</th>
                            <th style={{ padding: '15px 20px', textAlign: 'center', color: 'var(--text-light)', fontWeight: '600' }}>Status</th>
                            <th style={{ padding: '15px 20px', textAlign: 'right', color: 'var(--text-light)', fontWeight: '600' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rules.map(rule => (
                            <tr key={rule.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '20px', fontWeight: '500' }}>{rule.name}</td>
                                <td style={{ padding: '20px' }}>
                                    <span style={{
                                        background: '#f1f5f9',
                                        color: '#475569',
                                        padding: '4px 8px',
                                        borderRadius: '4px',
                                        fontSize: '0.85rem',
                                        fontWeight: '500'
                                    }}>
                                        {rule.audience}
                                    </span>
                                </td>
                                <td style={{ padding: '20px' }}>
                                    <span style={{
                                        color: rule.discount > 0 ? '#047857' : '#b91c1c',
                                        background: rule.discount > 0 ? '#d1fae5' : '#fee2e2',
                                        border: rule.discount > 0 ? '1px solid #a7f3d0' : '1px solid #fecaca',
                                        padding: '5px 10px',
                                        borderRadius: '20px',
                                        fontWeight: 'bold',
                                        fontSize: '0.9rem'
                                    }}>
                                        {rule.discount > 0 ? `-${rule.discount}% Off` : `+${Math.abs(rule.discount)}% Surge`}
                                    </span>
                                </td>
                                <td style={{ padding: '20px', textAlign: 'center' }}>
                                    {/* Custom Toggle Switch */}
                                    <div
                                        onClick={() => toggleRule(rule.id)}
                                        style={{
                                            display: 'inline-block',
                                            width: '50px',
                                            height: '26px',
                                            background: rule.active ? 'var(--primary)' : 'var(--charcoal-soft)',
                                            border: rule.active ? '1px solid var(--primary)' : '1px solid var(--charcoal)',
                                            borderRadius: '13px',
                                            position: 'relative',
                                            cursor: 'pointer',
                                            transition: 'background 0.3s, border 0.3s'
                                        }}
                                    >
                                        <div style={{
                                            position: 'absolute',
                                            top: '2px', /* Adjust top because of 1px border on parent */
                                            left: rule.active ? '25px' : '2px', /* Adjust left */
                                            width: '20px',
                                            height: '20px',
                                            background: '#fff',
                                            border: '1px solid #cbd5e1',
                                            borderRadius: '50%',
                                            transition: 'left 0.3s',
                                            boxShadow: '0 2px 4px rgba(0,0,0,0.5)'
                                        }}></div>
                                    </div>
                                </td>
                                <td style={{ padding: '20px', textAlign: 'right' }}>
                                    <button style={{ background: 'none', border: 'none', color: 'var(--text-light)', cursor: 'pointer', marginRight: '10px' }}>✏️ Edit</button>
                                    <button style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>🗑️ Delete</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

        </div>
    );
};

export default PricingEnginePanel;
