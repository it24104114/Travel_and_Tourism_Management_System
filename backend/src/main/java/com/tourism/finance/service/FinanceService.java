package com.tourism.finance.service;

import com.tourism.finance.entity.*;
import com.tourism.finance.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@SuppressWarnings("null")
public class FinanceService {

    @Autowired
    private EmployeeRepository employeeRepo;
    @Autowired
    private ExpenseRepository expenseRepo;
    @Autowired
    private RevenueRepository revenueRepo;
    @Autowired
    private FinancialTransactionRepository transactionRepo;
    @Autowired
    private FinancialReportRepository reportRepo;
    @Autowired
    private PayrollPaymentRepository payrollRepo;
    @Autowired
    private ServiceProviderPaymentRepository providerPaymentRepo;

    @Autowired
    private FinanceAuditService auditService;

    // ── Employees ──
    public List<Employee> getAllEmployees() {
        return employeeRepo.findAll();
    }

    public Optional<Employee> getEmployeeById(Long id) {
        return employeeRepo.findById(id);
    }

    @Transactional
    public Employee saveEmployee(Employee e) {
        Employee saved = employeeRepo.save(e);
        auditService.logFinanceAction("EMPLOYEE_SAVED employeeId=" + saved.getEmployeeId());
        return saved;
    }

    @Transactional
    public void deleteEmployee(Long id) {
        employeeRepo.deleteById(id);
        auditService.logFinanceAction("EMPLOYEE_DELETED employeeId=" + id);
    }

    // ── Expenses ──
    public List<Expense> getAllExpenses() {
        return expenseRepo.findAll();
    }

    @Transactional
    public Expense saveExpense(Expense e) {
        Expense saved = expenseRepo.save(e);
        auditService.logFinanceAction("EXPENSE_SAVED expenseId=" + saved.getExpenseId());
        return saved;
    }

    @Transactional
    public void deleteExpense(Long id) {
        expenseRepo.deleteById(id);
        auditService.logFinanceAction("EXPENSE_DELETED expenseId=" + id);
    }

    // ── Revenues ──
    public List<Revenue> getAllRevenues() {
        return revenueRepo.findAll();
    }

    @Transactional
    public Revenue saveRevenue(Revenue r) {
        Revenue saved = revenueRepo.save(r);
        auditService.logFinanceAction("REVENUE_SAVED revenueId=" + saved.getRevenueId());
        return saved;
    }

    @Transactional
    public void deleteRevenue(Long id) {
        revenueRepo.deleteById(id);
        auditService.logFinanceAction("REVENUE_DELETED revenueId=" + id);
    }

    // ── Transactions ──
    public List<FinancialTransaction> getAllTransactions() {
        return transactionRepo.findAll();
    }

    public List<FinancialTransaction> getTransactionsByEmployee(Long employeeId) {
        return transactionRepo.findByEmployeeId(employeeId);
    }

    @Transactional
    public FinancialTransaction saveTransaction(FinancialTransaction t) {
        FinancialTransaction saved = transactionRepo.save(t);
        auditService.logFinanceAction("FINANCIAL_TX_SAVED transactionId=" + saved.getTransactionId());
        return saved;
    }

    @Transactional
    public void deleteTransaction(Long id) {
        transactionRepo.deleteById(id);
        auditService.logFinanceAction("FINANCIAL_TX_DELETED transactionId=" + id);
    }

    // ── Reports ──
    public List<FinancialReport> getAllReports() {
        return reportRepo.findAll();
    }

    @Transactional
    public FinancialReport generateReport(FinancialReport report) {
        if (report.getStartDate() == null || report.getEndDate() == null) {
            throw new IllegalArgumentException("startDate and endDate are required");
        }
        if (report.getStartDate().isAfter(report.getEndDate())) {
            throw new IllegalArgumentException("startDate cannot be after endDate");
        }

        double totalRev = revenueRepo.sumAmountBetween(report.getStartDate(), report.getEndDate());
        double totalExp = expenseRepo.sumAmountBetween(report.getStartDate(), report.getEndDate());
        report.setTotalRevenue(totalRev);
        report.setTotalExpense(totalExp);
        report.setNetProfit(totalRev - totalExp);
        FinancialReport saved = reportRepo.save(report);
        auditService.logFinanceAction("REPORT_GENERATED reportId=" + saved.getReportId());
        return saved;
    }

    @Transactional
    public void deleteReport(Long id) {
        reportRepo.deleteById(id);
        auditService.logFinanceAction("REPORT_DELETED reportId=" + id);
    }

    // ── Payroll ──
    public List<PayrollPayment> getAllPayrolls() {
        return payrollRepo.findAll();
    }

    public List<PayrollPayment> getPayrollsByEmployee(Long employeeId) {
        return payrollRepo.findByEmployeeId(employeeId);
    }

    @Transactional
    public PayrollPayment savePayroll(PayrollPayment p) {
        PayrollPayment saved = payrollRepo.save(p);
        auditService.logFinanceAction("PAYROLL_SAVED payrollId=" + saved.getPayrollId());
        return saved;
    }

    @Transactional
    public void deletePayroll(Long id) {
        payrollRepo.deleteById(id);
        auditService.logFinanceAction("PAYROLL_DELETED payrollId=" + id);
    }

    // ── Provider Payments ──
    public List<ServiceProviderPayment> getAllProviderPayments() {
        return providerPaymentRepo.findAll();
    }

    public List<ServiceProviderPayment> getProviderPaymentsByProvider(Long providerId) {
        return providerPaymentRepo.findByProviderId(providerId);
    }

    @Transactional
    public ServiceProviderPayment saveProviderPayment(ServiceProviderPayment p) {
        ServiceProviderPayment saved = providerPaymentRepo.save(p);
        auditService.logFinanceAction("PROVIDER_PAYMENT_SAVED providerPaymentId=" + saved.getProviderPaymentId());
        return saved;
    }

    @Transactional
    public void deleteProviderPayment(Long id) {
        providerPaymentRepo.deleteById(id);
        auditService.logFinanceAction("PROVIDER_PAYMENT_DELETED providerPaymentId=" + id);
    }
}
