import { useEffect, useMemo, useState } from 'react';
import api from '../../api';
import './FeaturePanel.css';

const DEMO_REPORT_JOBS = [
    {
        jobId: 'demo-001',
        reportType: 'MONTHLY',
        startDate: '2026-03-01',
        endDate: '2026-03-28',
        format: 'pdf',
        status: 'COMPLETED',
        createdAt: new Date().toISOString(),
    },
    {
        jobId: 'demo-002',
        reportType: 'WEEKLY',
        startDate: '2026-03-21',
        endDate: '2026-03-28',
        format: 'csv',
        status: 'IN_PROGRESS',
        createdAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
    },
    {
        jobId: 'demo-003',
        reportType: 'DAILY',
        startDate: '2026-03-27',
        endDate: '2026-03-27',
        format: 'csv',
        status: 'FAILED',
        createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    },
];

const TABS = [
    { id: 'expenses', label: '💸 Expenses' },
    { id: 'revenues', label: '📈 Manual Revenue' },
    { id: 'payments', label: '💳 System Revenue' },
    { id: 'employees', label: '👔 Employees' },
    { id: 'payroll', label: '💳 Payroll' },
    { id: 'reports', label: '📊 Reports' },
    { id: 'analytics', label: '🧠 Analytics' },
];

const FinanceManagementPanel = () => {
    const [tab, setTab] = useState('expenses');
    const [data, setData] = useState({});
    const [loading, setLoading] = useState(false);
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({});
    const [saving, setSaving] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const [reportApiUnavailable, setReportApiUnavailable] = useState(false);
    const [reportsMode, setReportsMode] = useState('live');
    const [dbStatus, setDbStatus] = useState(null);
    const [dbStatusLoading, setDbStatusLoading] = useState(false);
    const [seedCount, setSeedCount] = useState(40);
    const [isSeeding, setIsSeeding] = useState(false);
    const [seedMessage, setSeedMessage] = useState('');
    const [reportFilters, setReportFilters] = useState({ status: 'ALL', type: 'ALL', query: '' });
    const [analyticsLoading, setAnalyticsLoading] = useState(false);
    const [analyticsError, setAnalyticsError] = useState('');
    const [fraudData, setFraudData] = useState(null);
    const [forecastData, setForecastData] = useState(null);
    const [segmentData, setSegmentData] = useState(null);

    const urls = {
        expenses: { list: '/finance/expenses', id: 'expenseId', create: '/finance/expenses', update: (id) => `/finance/expenses/${id}`, del: (id) => `/finance/expenses/${id}` },
        revenues: { list: '/finance/revenues', id: 'revenueId', create: '/finance/revenues', update: (id) => `/finance/revenues/${id}`, del: (id) => `/finance/revenues/${id}` },
        payments: { list: '/pricing/payments', id: 'paymentId', readOnly: true },
        employees: { list: '/finance/employees', id: 'employeeId', create: '/finance/employees', update: (id) => `/finance/employees/${id}`, del: (id) => `/finance/employees/${id}` },
        payroll: { list: '/finance/payroll', id: 'payrollId', create: '/finance/payroll', update: (id) => `/finance/payroll/${id}`, del: (id) => `/finance/payroll/${id}` },
        reports: { list: '/finance/reports/jobs', id: 'jobId', create: '/finance/reports/jobs' },
        analytics: { list: '/pricing/payments', id: 'paymentId', readOnly: true },
    };

    const loadDbStatus = async () => {
        setDbStatusLoading(true);
        try {
            const res = await api.get('/finance/db-status');
            setDbStatus(res);
        } catch (e) {
            setDbStatus({ connected: false, message: e.message || 'DB status check failed', counts: {} });
        } finally {
            setDbStatusLoading(false);
        }
    };

    const load = async (t = tab) => {
        setLoading(true);
        setErrorMsg('');
        try {
            const result = await api.get(urls[t].list);
            setData(prev => ({ ...prev, [t]: result || [] }));
            if (t === 'reports') {
                setReportApiUnavailable(false);
                if (reportsMode === 'demo') setReportsMode('live');
            }
        } catch (e) {
            if (t === 'reports' && reportsMode === 'demo') {
                setData(prev => ({ ...prev, [t]: DEMO_REPORT_JOBS }));
            } else {
                setData(prev => ({ ...prev, [t]: [] }));
            }
            setErrorMsg(e.message || 'Failed to load data');
            if (t === 'reports') setReportApiUnavailable(true);
        }
        finally { setLoading(false); }
    };

    useEffect(() => { if (!data[tab]) load(tab); }, [tab]);

    useEffect(() => {
        loadDbStatus();
    }, []);

    useEffect(() => {
        if (tab !== 'reports') return undefined;
        const handle = setInterval(() => {
            load('reports');
        }, 5000);
        return () => clearInterval(handle);
    }, [tab]);

    const items = data[tab] || [];
    const cfg = urls[tab];
    const reportJobs = data.reports || [];
    const reportTypeOptions = useMemo(() => {
        const all = reportJobs.map(r => r.reportType).filter(Boolean);
        return ['ALL', ...new Set(all)];
    }, [reportJobs]);

    const filteredReportJobs = useMemo(() => {
        return reportJobs.filter(job => {
            const statusOk = reportFilters.status === 'ALL' || (job.status || '').toUpperCase() === reportFilters.status;
            const typeOk = reportFilters.type === 'ALL' || (job.reportType || '').toUpperCase() === reportFilters.type;
            const text = reportFilters.query.trim().toLowerCase();
            const queryOk = text.length === 0
                || (job.jobId || '').toLowerCase().includes(text)
                || (job.generatedBy || '').toLowerCase().includes(text)
                || (job.format || '').toLowerCase().includes(text);
            return statusOk && typeOk && queryOk;
        });
    }, [reportJobs, reportFilters]);

    const visibleItems = tab === 'reports' ? filteredReportJobs : items;

    const reportsKpi = {
        total: reportJobs.length,
        completed: reportJobs.filter(r => r.status === 'COMPLETED').length,
        running: reportJobs.filter(r => r.status === 'IN_PROGRESS' || r.status === 'QUEUED').length,
        failed: reportJobs.filter(r => r.status === 'FAILED').length,
    };

    const openCreate = () => {
        setForm(getDefaultForm(tab));
        setModal({ mode: 'create' });
    };

    const openEdit = (item) => {
        setForm({ ...item });
        setModal({ mode: 'edit', item });
    };

    const handleSave = async (e) => {
        e.preventDefault(); setSaving(true);
        try {
            if (modal.mode === 'create') {
                await api.post(cfg.create, form);
            } else {
                await api.put(cfg.update(modal.item[cfg.id]), form);
            }
            await load(tab); setModal(null);
        } catch (e) { alert('Error: ' + e.message); }
        finally { setSaving(false); }
    };

    const handleDelete = async () => {
        try {
            await api.del(cfg.del(deleteTarget[cfg.id]));
            setData(prev => ({ ...prev, [tab]: prev[tab]?.filter(i => i[cfg.id] !== deleteTarget[cfg.id]) }));
            setDeleteTarget(null);
        } catch (e) { alert('Error: ' + e.message); }
    };

    const getDefaultForm = (t) => {
        if (t === 'expenses') return { category: '', amount: '', description: '', expenseDate: '', status: 'PENDING' };
        if (t === 'revenues') return { source: '', amount: '', description: '', revenueDate: '', category: '' };
        if (t === 'employees') return { name: '', position: '', department: '', salary: '', hireDate: '', status: 'ACTIVE' };
        if (t === 'payroll') return { employeeId: '', amount: '', paymentDate: '', paymentMethod: 'BANK_TRANSFER', status: 'PENDING' };
        if (t === 'reports') return { reportType: 'MONTHLY', startDate: '', endDate: '', generatedBy: 'Admin', format: 'csv' };
        return {};
    };

    const downloadReportJob = async (jobId) => {
        if (reportsMode === 'demo') {
            alert('Demo mode is active. Switch to Live mode to download real files.');
            return;
        }
        try {
            const { blob, fileName } = await api.getBlob(`/finance/reports/jobs/${jobId}/download`);
            const objectUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = objectUrl;
            a.download = fileName;
            a.click();
            URL.revokeObjectURL(objectUrl);
        } catch (e) {
            alert('Download failed: ' + e.message);
        }
    };

    const enableDemoReports = () => {
        setReportsMode('demo');
        setData(prev => ({ ...prev, reports: DEMO_REPORT_JOBS }));
        setErrorMsg('Backend is unavailable. Showing demo report jobs.');
    };

    const switchToLiveReports = async () => {
        setReportsMode('live');
        await load('reports');
    };

    const seedFinanceData = async (force = false) => {
        setIsSeeding(true);
        setSeedMessage('');
        try {
            const result = await api.post(`/finance/seed-demo?count=${seedCount}&force=${force}`, {});
            const inserted = result.inserted
                ? `Inserted E:${result.inserted.expenses}, R:${result.inserted.revenues}, Emp:${result.inserted.employees}, Pay:${result.inserted.payments}`
                : (result.reason || 'No new rows inserted');
            setSeedMessage(inserted);
            await Promise.all([loadDbStatus(), load(tab)]);
        } catch (e) {
            setSeedMessage('Seeding failed: ' + (e.message || 'Unknown error'));
        } finally {
            setIsSeeding(false);
        }
    };

    const ensureAnalyticsData = async () => {
        const jobs = [];
        if (!data.payments) jobs.push(load('payments'));
        if (!data.revenues) jobs.push(load('revenues'));
        if (jobs.length > 0) await Promise.all(jobs);
    };

    const runFraudCheck = async () => {
        setAnalyticsLoading(true);
        setAnalyticsError('');
        try {
            await ensureAnalyticsData();
            const payments = data.payments || [];
            const rows = (payments.length > 0 ? payments : [{ amount: 8500, userId: 1 }, { amount: 250000, userId: 2 }, { amount: 14000, userId: 1 }])
                .slice(0, 30)
                .map((p, idx) => ({
                    transaction_id: p.paymentId || idx + 1,
                    amount: Number(p.amount || 0),
                    frequency_per_hour: (idx % 5) + 1,
                    hour_of_day: (idx * 2) % 24,
                    user_history_avg: Math.max(1000, Number(p.amount || 10000) * 0.65),
                }));

            const result = await api.post('/finance/fraud-check', { transactions: rows });
            setFraudData(result);
        } catch (e) {
            setAnalyticsError(e.message || 'Fraud analysis failed');
        } finally {
            setAnalyticsLoading(false);
        }
    };

    const runForecast = async () => {
        setAnalyticsLoading(true);
        setAnalyticsError('');
        try {
            await ensureAnalyticsData();
            const revenues = data.revenues || [];
            const grouped = revenues.reduce((acc, row) => {
                const key = (row.revenueDate || '').slice(0, 7);
                if (!key) return acc;
                acc[key] = (acc[key] || 0) + Number(row.amount || 0);
                return acc;
            }, {});

            let history = Object.entries(grouped)
                .sort(([a], [b]) => a.localeCompare(b))
                .slice(-12)
                .map(([_, value], idx) => ({ month_index: idx, revenue: Number(value.toFixed(2)) }));

            if (history.length < 3) {
                history = [
                    { month_index: 0, revenue: 480000 },
                    { month_index: 1, revenue: 512000 },
                    { month_index: 2, revenue: 555000 },
                    { month_index: 3, revenue: 602000 },
                ];
            }

            const result = await api.post('/finance/insights/forecast', {
                history,
                forecast_horizon_months: 3,
            });
            setForecastData(result);
        } catch (e) {
            setAnalyticsError(e.message || 'Forecast generation failed');
        } finally {
            setAnalyticsLoading(false);
        }
    };

    const runSegmentation = async () => {
        setAnalyticsLoading(true);
        setAnalyticsError('');
        try {
            await ensureAnalyticsData();
            const payments = data.payments || [];
            const byUser = payments.reduce((acc, row) => {
                const userId = row.userId || 0;
                if (!acc[userId]) acc[userId] = { count: 0, total: 0 };
                acc[userId].count += 1;
                acc[userId].total += Number(row.amount || 0);
                return acc;
            }, {});

            let customers = Object.entries(byUser).map(([customerId, stat]) => ({
                customer_id: Number(customerId),
                total_spend: Number(stat.total.toFixed(2)),
                bookings_count: stat.count,
                avg_order_value: Number((stat.total / Math.max(1, stat.count)).toFixed(2)),
            }));

            if (customers.length < 3) {
                customers = [
                    { customer_id: 1, total_spend: 140000, bookings_count: 9, avg_order_value: 15555 },
                    { customer_id: 2, total_spend: 54000, bookings_count: 5, avg_order_value: 10800 },
                    { customer_id: 3, total_spend: 28000, bookings_count: 3, avg_order_value: 9333 },
                    { customer_id: 4, total_spend: 450000, bookings_count: 13, avg_order_value: 34615 },
                ];
            }

            const result = await api.post('/finance/insights/segment', {
                customers,
                clusters: 3,
            });
            setSegmentData(result);
        } catch (e) {
            setAnalyticsError(e.message || 'Segmentation failed');
        } finally {
            setAnalyticsLoading(false);
        }
    };

    const renderAnalyticsPanel = () => {
        const fraudRows = fraudData?.results || [];
        return (
            <div className="fp-analytics-root">
                <div className="fp-header-actions" style={{ marginBottom: '1rem' }}>
                    <button className="fp-btn fp-btn-primary" onClick={runFraudCheck} disabled={analyticsLoading}>Run Fraud Check</button>
                    <button className="fp-btn fp-btn-ghost" onClick={runForecast} disabled={analyticsLoading}>Run Revenue Forecast</button>
                    <button className="fp-btn fp-btn-ghost" onClick={runSegmentation} disabled={analyticsLoading}>Run Customer Segments</button>
                </div>

                {analyticsError && <p className="fp-subtitle" style={{ color: '#b91c1c' }}>{analyticsError}</p>}

                <div className="fp-kpi-grid">
                    <div className="fp-kpi-card"><p>Fraud Rows</p><h4>{fraudRows.length}</h4></div>
                    <div className="fp-kpi-card"><p>Blocked Alerts</p><h4>{fraudRows.filter(r => r.is_blocked).length}</h4></div>
                    <div className="fp-kpi-card"><p>Forecast Points</p><h4>{forecastData?.forecast?.length || 0}</h4></div>
                    <div className="fp-kpi-card"><p>Customer Clusters</p><h4>{segmentData?.clusters || 0}</h4></div>
                </div>

                {fraudRows.length > 0 && (
                    <div className="fp-table-wrap" style={{ marginTop: '1rem' }}>
                        <table className="fp-table">
                            <thead>
                                <tr><th>Transaction</th><th>Risk</th><th>Blocked</th><th>Flags</th></tr>
                            </thead>
                            <tbody>
                                {fraudRows.slice(0, 12).map((row) => (
                                    <tr key={row.transaction_id}>
                                        <td>#{row.transaction_id}</td>
                                        <td>{Math.round((row.risk_score || 0) * 100)}%</td>
                                        <td>
                                            <span className={`fp-badge ${row.is_blocked ? 'fp-badge-failed' : 'fp-badge-completed'}`}>
                                                {row.is_blocked ? 'YES' : 'NO'}
                                            </span>
                                        </td>
                                        <td>{(row.flagged_features || []).join(', ') || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {forecastData?.forecast?.length > 0 && (
                    <div className="fp-forecast-bars">
                        {forecastData.forecast.map((f) => (
                            <div key={f.month_index} className="fp-forecast-item">
                                <span>M+{f.month_index}</span>
                                <div className="fp-forecast-bar" style={{ width: `${Math.min(100, Math.max(8, (f.predicted_revenue / 10000)))}%` }} />
                                <strong>LKR {Number(f.predicted_revenue).toLocaleString()}</strong>
                            </div>
                        ))}
                    </div>
                )}

                {segmentData?.assignments?.length > 0 && (
                    <div className="fp-table-wrap" style={{ marginTop: '1rem' }}>
                        <table className="fp-table">
                            <thead>
                                <tr><th>Customer</th><th>Segment</th></tr>
                            </thead>
                            <tbody>
                                {segmentData.assignments.slice(0, 12).map((a) => (
                                    <tr key={a.customer_id}><td>U-{a.customer_id}</td><td>Segment {a.segment}</td></tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        );
    };

    const renderRow = (item) => {
        const id = item[cfg.id];
        return (
            <tr key={id}>
                <td><span className="fp-id">#{id}</span></td>
                {tab === 'expenses' && <><td>{item.category}</td><td className="fp-money">LKR {Number(item.amount).toLocaleString()}</td><td>{item.description}</td><td>{item.expenseDate}</td><td><span className={`fp-badge fp-badge-${item.status?.toLowerCase()}`}>{item.status}</span></td></>}
                {tab === 'revenues' && <><td>{item.source}</td><td className="fp-money-green">LKR {Number(item.amount).toLocaleString()}</td><td>{item.description}</td><td>{item.revenueDate}</td><td>{item.category}</td></>}
                {tab === 'payments' && <><td>U-{item.userId}</td><td className="fp-money-green">${Number(item.amount).toFixed(2)}</td><td>{item.paymentMethod}</td><td>{new Date(item.transactionDate).toLocaleDateString()}</td><td><span className={`fp-badge fp-badge-${item.paymentStatus?.toLowerCase()}`}>{item.paymentStatus}</span></td></>}
                {tab === 'employees' && <><td><strong>{item.name}</strong></td><td>{item.position}</td><td>{item.department}</td><td>LKR {Number(item.salary).toLocaleString()}</td><td><span className={`fp-badge fp-badge-${item.status?.toLowerCase()}`}>{item.status}</span></td></>}
                {tab === 'payroll' && <><td>#{item.employeeId}</td><td className="fp-money">LKR {Number(item.amount).toLocaleString()}</td><td>{item.paymentDate}</td><td>{item.paymentMethod}</td><td><span className={`fp-badge fp-badge-${item.status?.toLowerCase()}`}>{item.status}</span></td></>}
                {tab === 'reports' && <>
                    <td>{item.reportType}</td>
                    <td>{item.startDate}</td>
                    <td>{item.endDate}</td>
                    <td>{item.format?.toUpperCase()}</td>
                    <td><span className={`fp-badge fp-badge-${item.status?.toLowerCase()}`}>{item.status}</span></td>
                    <td>{item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}</td>
                </>}
                <td>
                    <div className="fp-actions">
                        {!cfg.readOnly && tab !== 'reports' && <button className="fp-btn fp-btn-edit" onClick={() => openEdit(item)}>Edit</button>}
                        {tab === 'reports' && item.status === 'COMPLETED' && (
                            <button className="fp-btn fp-btn-view" onClick={() => downloadReportJob(item.jobId)}>Download</button>
                        )}
                        {!cfg.readOnly && tab !== 'reports' && <button className="fp-btn fp-btn-danger" onClick={() => setDeleteTarget(item)}>Delete</button>}
                    </div>
                </td>
            </tr>
        );
    };

    const renderHeaders = () => {
        if (tab === 'expenses') return <tr><th>ID</th><th>Category</th><th>Amount</th><th>Description</th><th>Date</th><th>Status</th><th>Actions</th></tr>;
        if (tab === 'revenues') return <tr><th>ID</th><th>Source</th><th>Amount</th><th>Description</th><th>Date</th><th>Category</th><th>Actions</th></tr>;
        if (tab === 'payments') return <tr><th>ID</th><th>User</th><th>Amount</th><th>Method</th><th>Date</th><th>Status</th><th>Actions</th></tr>;
        if (tab === 'employees') return <tr><th>ID</th><th>Name</th><th>Position</th><th>Department</th><th>Salary</th><th>Status</th><th>Actions</th></tr>;
        if (tab === 'payroll') return <tr><th>ID</th><th>Employee</th><th>Amount</th><th>Date</th><th>Method</th><th>Status</th><th>Actions</th></tr>;
        if (tab === 'reports') return <tr><th>Job</th><th>Type</th><th>Start</th><th>End</th><th>Format</th><th>Status</th><th>Created</th><th>Actions</th></tr>;
        if (tab === 'analytics') return null;
    };

    const renderFormFields = () => {
        const fc = (field, label, type = 'text', opts = null) => (
            <div className="fp-form-group" key={field}>
                <label>{label}</label>
                {opts ? (
                    <select value={form[field] || ''} onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))}>
                        {opts.map(o => <option key={o}>{o}</option>)}
                    </select>
                ) : (
                    <input type={type} value={form[field] || ''} onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))} />
                )}
            </div>
        );
        if (tab === 'expenses') return [fc('category', 'Category'), fc('amount', 'Amount (LKR)', 'number'), fc('description', 'Description'), fc('expenseDate', 'Date', 'date'), fc('status', 'Status', 'text', ['PENDING', 'APPROVED', 'REJECTED'])];
        if (tab === 'revenues') return [fc('source', 'Revenue Source'), fc('amount', 'Amount (LKR)', 'number'), fc('description', 'Description'), fc('revenueDate', 'Date', 'date'), fc('category', 'Category')];
        if (tab === 'employees') return [fc('name', 'Name'), fc('position', 'Position'), fc('department', 'Department'), fc('salary', 'Salary (LKR)', 'number'), fc('hireDate', 'Hire Date', 'date'), fc('status', 'Status', 'text', ['ACTIVE', 'ON_LEAVE', 'TERMINATED'])];
        if (tab === 'payroll') return [fc('employeeId', 'Employee ID'), fc('amount', 'Amount (LKR)', 'number'), fc('paymentDate', 'Payment Date', 'date'), fc('paymentMethod', 'Method', 'text', ['BANK_TRANSFER', 'CHEQUE', 'CASH']), fc('status', 'Status', 'text', ['PENDING', 'COMPLETED', 'FAILED'])];
        if (tab === 'reports') return [
            fc('reportType', 'Report Type', 'text', ['MONTHLY', 'QUARTERLY', 'ANNUAL', 'DAILY']),
            fc('startDate', 'Start Date', 'date'),
            fc('endDate', 'End Date', 'date'),
            fc('generatedBy', 'Generated By'),
            fc('format', 'Output Format', 'text', ['csv', 'pdf']),
        ];
    };

    return (
        <div className="fp-root">
            <div className="fp-header">
                <div>
                    <h2 className="fp-title">💰 Finance Management</h2>
                </div>
                <div className="fp-header-actions">
                    <input
                        type="number"
                        min="10"
                        max="200"
                        value={seedCount}
                        onChange={(e) => setSeedCount(Number(e.target.value || 40))}
                        className="fp-input"
                        style={{ width: '6rem' }}
                    />
                    <button className="fp-btn fp-btn-ghost" onClick={() => seedFinanceData(false)} disabled={isSeeding}>
                        {isSeeding ? 'Seeding…' : 'Seed Data'}
                    </button>
                    <button className="fp-btn fp-btn-ghost" onClick={() => seedFinanceData(true)} disabled={isSeeding}>Force Seed</button>
                    {!cfg.readOnly && tab !== 'analytics' && (
                        <button className="fp-btn fp-btn-primary" onClick={openCreate}>
                            + {tab === 'reports' ? 'Generate Report Job' : `Add ${tab.charAt(0).toUpperCase() + tab.slice(1, -1)}`}
                        </button>
                    )}
                </div>
            </div>

            <div className={`fp-report-banner ${dbStatus?.connected ? 'fp-db-ok' : 'fp-db-fail'}`}>
                <div>
                    <strong>{dbStatusLoading ? 'Checking Supabase DB…' : (dbStatus?.connected ? 'Supabase DB connected' : 'Supabase DB issue')}</strong>
                    <span>{dbStatus?.message || 'No status available'}</span>
                </div>
                <div className="fp-header-actions">
                    <button className="fp-btn fp-btn-ghost" onClick={loadDbStatus} disabled={dbStatusLoading}>Refresh DB Status</button>
                </div>
            </div>

            {seedMessage && <p className="fp-subtitle" style={{ color: '#14532d', marginBottom: '1rem' }}>{seedMessage}</p>}

            {tab === 'reports' && (
                <div className="fp-report-banner">
                    <div>
                        <strong>Async Reporting Engine</strong>
                        <span>{reportsMode === 'demo' ? ' Demo mode active.' : ' Live mode active.'}</span>
                    </div>
                    <div className="fp-header-actions">
                        {reportApiUnavailable && reportsMode !== 'demo' && (
                            <button className="fp-btn fp-btn-ghost" onClick={enableDemoReports}>Use Demo Data</button>
                        )}
                        {reportsMode === 'demo' && (
                            <button className="fp-btn fp-btn-ghost" onClick={switchToLiveReports}>Back To Live</button>
                        )}
                        <button className="fp-btn fp-btn-ghost" onClick={() => load('reports')}>Refresh Jobs</button>
                    </div>
                </div>
            )}

            {tab === 'reports' && (
                <div className="fp-kpi-grid">
                    <div className="fp-kpi-card"><p>Total Jobs</p><h4>{reportsKpi.total}</h4></div>
                    <div className="fp-kpi-card"><p>Completed</p><h4>{reportsKpi.completed}</h4></div>
                    <div className="fp-kpi-card"><p>Running</p><h4>{reportsKpi.running}</h4></div>
                    <div className="fp-kpi-card"><p>Failed</p><h4>{reportsKpi.failed}</h4></div>
                </div>
            )}

            {tab === 'reports' && (
                <div className="fp-form-grid" style={{ marginBottom: '1rem' }}>
                    <div className="fp-form-group">
                        <label>Status</label>
                        <select value={reportFilters.status} onChange={(e) => setReportFilters(p => ({ ...p, status: e.target.value }))}>
                            <option value="ALL">ALL</option>
                            <option value="QUEUED">QUEUED</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="COMPLETED">COMPLETED</option>
                            <option value="FAILED">FAILED</option>
                        </select>
                    </div>
                    <div className="fp-form-group">
                        <label>Report Type</label>
                        <select value={reportFilters.type} onChange={(e) => setReportFilters(p => ({ ...p, type: e.target.value }))}>
                            {reportTypeOptions.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </div>
                    <div className="fp-form-group">
                        <label>Search</label>
                        <input
                            type="text"
                            placeholder="job id / generated by / format"
                            value={reportFilters.query}
                            onChange={(e) => setReportFilters(p => ({ ...p, query: e.target.value }))}
                        />
                    </div>
                </div>
            )}

            <div className="fp-tabs">
                {TABS.map(t => (
                    <button key={t.id} className={`fp-tab-btn${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
                        {t.label}
                    </button>
                ))}
            </div>

            {errorMsg && <p className="fp-subtitle" style={{ color: '#b91c1c', marginBottom: '1rem' }}>{errorMsg}</p>}

            {tab === 'analytics' && renderAnalyticsPanel()}

            {loading ? (
                <div className="fp-loading"><div className="fp-spinner" /><span>Loading…</span></div>
            ) : tab === 'analytics' ? null : (
                <div className="fp-table-wrap">
                    <table className="fp-table">
                        <thead>{renderHeaders()}</thead>
                        <tbody>
                            {visibleItems.length === 0 ? (
                                <tr><td colSpan="8" className="fp-empty">No records found.</td></tr>
                            ) : visibleItems.map(renderRow)}
                        </tbody>
                    </table>
                </div>
            )}

            {modal && (
                <div className="fp-modal-overlay" onClick={() => setModal(null)}>
                    <div className="fp-modal fp-modal-lg" onClick={e => e.stopPropagation()}>
                        <div className="fp-modal-header">
                            <h3>{modal.mode === 'create' ? `+ New ${tab.slice(0, -1)}` : `Edit Record`}</h3>
                            <button className="fp-modal-close" onClick={() => setModal(null)}>✕</button>
                        </div>
                        <form onSubmit={handleSave}>
                            <div className="fp-form-grid">{renderFormFields()}</div>
                            <div className="fp-modal-footer">
                                <button type="button" className="fp-btn fp-btn-ghost" onClick={() => setModal(null)}>Cancel</button>
                                <button type="submit" className="fp-btn fp-btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteTarget && (
                <div className="fp-modal-overlay" onClick={() => setDeleteTarget(null)}>
                    <div className="fp-modal fp-modal-sm" onClick={e => e.stopPropagation()}>
                        <div className="fp-modal-header"><h3>⚠️ Confirm Deletion</h3><button className="fp-modal-close" onClick={() => setDeleteTarget(null)}>✕</button></div>
                        <p className="fp-modal-text">Delete this record? This cannot be undone.</p>
                        <div className="fp-modal-footer">
                            <button className="fp-btn fp-btn-ghost" onClick={() => setDeleteTarget(null)}>Cancel</button>
                            <button className="fp-btn fp-btn-danger" onClick={handleDelete}>Delete</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FinanceManagementPanel;
