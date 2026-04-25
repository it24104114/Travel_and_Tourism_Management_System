package com.tourism.finance.service;

import com.tourism.finance.entity.Employee;
import com.tourism.finance.entity.Expense;
import com.tourism.finance.entity.PayrollPayment;
import com.tourism.finance.entity.Revenue;
import com.tourism.finance.repository.EmployeeRepository;
import com.tourism.finance.repository.ExpenseRepository;
import com.tourism.finance.repository.PayrollPaymentRepository;
import com.tourism.finance.repository.RevenueRepository;
import com.tourism.auth.repository.UserRepository;
import com.tourism.pricing.entity.Payment;
import com.tourism.pricing.repository.PaymentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

@Service
public class FinanceSeedService {

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private RevenueRepository revenueRepository;

    @Autowired
    private PayrollPaymentRepository payrollPaymentRepository;

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private UserRepository userRepository;

    private final Random random = new Random(42);

    public Map<String, Object> getDbStatus() {
        Map<String, Object> counts = new HashMap<>();
        try {
            counts.put("employees", employeeRepository.count());
            counts.put("expenses", expenseRepository.count());
            counts.put("revenues", revenueRepository.count());
            counts.put("payroll", payrollPaymentRepository.count());
            counts.put("payments", paymentRepository.count());

            return Map.of(
                    "connected", true,
                    "message", "Supabase/PostgreSQL connection is healthy",
                    "counts", counts
            );
        } catch (Exception ex) {
            return Map.of(
                    "connected", false,
                    "message", "Database health check failed: " + ex.getMessage(),
                    "counts", counts
            );
        }
    }

    @Transactional
    public Map<String, Object> seedDemoData(int requestedCount, boolean force) {
        int count = Math.max(10, Math.min(requestedCount, 200));

        long expensesBefore = expenseRepository.count();
        long revenuesBefore = revenueRepository.count();
        long employeesBefore = employeeRepository.count();
        long payrollBefore = payrollPaymentRepository.count();
        long paymentsBefore = paymentRepository.count();

        if (!force && expensesBefore > 0 && revenuesBefore > 0 && employeesBefore > 0 && payrollBefore > 0 && paymentsBefore > 0) {
            return Map.of(
                    "status", "skipped",
                    "reason", "Finance tables already contain data. Use force=true to append more rows.",
                    "before", Map.of(
                            "employees", employeesBefore,
                            "expenses", expensesBefore,
                            "revenues", revenuesBefore,
                            "payroll", payrollBefore,
                            "payments", paymentsBefore
                    )
            );
        }

        List<Employee> seededEmployees = seedEmployees(Math.max(8, count / 4));
        seedExpenses(count);
        seedRevenues(count);
        seedPayroll(Math.max(8, count / 4), seededEmployees);
        seedPayments(count);

        long expensesAfter = expenseRepository.count();
        long revenuesAfter = revenueRepository.count();
        long employeesAfter = employeeRepository.count();
        long payrollAfter = payrollPaymentRepository.count();
        long paymentsAfter = paymentRepository.count();

        return Map.of(
                "status", "ok",
                "message", "Finance demo data seeded successfully",
                "requestedCount", requestedCount,
                "appliedCount", count,
                "before", Map.of(
                        "employees", employeesBefore,
                        "expenses", expensesBefore,
                        "revenues", revenuesBefore,
                        "payroll", payrollBefore,
                        "payments", paymentsBefore
                ),
                "after", Map.of(
                        "employees", employeesAfter,
                        "expenses", expensesAfter,
                        "revenues", revenuesAfter,
                        "payroll", payrollAfter,
                        "payments", paymentsAfter
                ),
                "inserted", Map.of(
                        "employees", employeesAfter - employeesBefore,
                        "expenses", expensesAfter - expensesBefore,
                        "revenues", revenuesAfter - revenuesBefore,
                        "payroll", payrollAfter - payrollBefore,
                        "payments", paymentsAfter - paymentsBefore
                )
        );
    }

    private List<Employee> seedEmployees(int count) {
        List<Employee> employees = new ArrayList<>();
        String[] departments = {"Finance", "Operations", "Support", "Marketing", "Admin"};
        String[] positions = {"Analyst", "Executive", "Manager", "Associate", "Officer"};

        for (int i = 0; i < count; i++) {
            Employee employee = new Employee();
            employee.setName("Finance Employee " + (i + 1));
            employee.setDepartment(departments[i % departments.length]);
            employee.setPosition(positions[i % positions.length]);
            employee.setSalary(85000.0 + random.nextInt(65000));
            employee.setHireDate(LocalDate.now().minusDays(random.nextInt(900) + 30));
            employee.setStatus(i % 7 == 0 ? "ON_LEAVE" : "ACTIVE");
            employees.add(employeeRepository.save(employee));
        }

        return employees;
    }

    private void seedExpenses(int count) {
        String[] categories = {"Fuel", "Accommodation", "Operations", "Marketing", "Insurance", "Maintenance"};
        String[] statuses = {"PENDING", "APPROVED", "REJECTED"};

        for (int i = 0; i < count; i++) {
            Expense expense = new Expense();
            expense.setCategory(categories[i % categories.length]);
            expense.setAmount(5000.0 + random.nextInt(95000));
            expense.setDescription("Seed expense item " + (i + 1));
            expense.setExpenseDate(LocalDate.now().minusDays(random.nextInt(180)));
            expense.setStatus(statuses[i % statuses.length]);
            expenseRepository.save(expense);
        }
    }

    private void seedRevenues(int count) {
        String[] sources = {"Package Booking", "Hotel Booking", "Transport", "Guide Service", "Partner Program"};
        String[] categories = {"Travel", "Stay", "Transport", "Guide", "Other"};

        for (int i = 0; i < count; i++) {
            Revenue revenue = new Revenue();
            revenue.setSource(sources[i % sources.length]);
            revenue.setAmount(15000.0 + random.nextInt(180000));
            revenue.setDescription("Seed revenue item " + (i + 1));
            revenue.setRevenueDate(LocalDate.now().minusDays(random.nextInt(180)));
            revenue.setCategory(categories[i % categories.length]);
            revenueRepository.save(revenue);
        }
    }

    private void seedPayroll(int count, List<Employee> employees) {
        if (employees.isEmpty()) {
            employees = employeeRepository.findAll();
        }
        if (employees.isEmpty()) {
            return;
        }

        String[] methods = {"BANK_TRANSFER", "CHEQUE", "CASH"};
        String[] statuses = {"COMPLETED", "PENDING", "FAILED"};

        for (int i = 0; i < count; i++) {
            Employee employee = employees.get(i % employees.size());
            PayrollPayment payroll = new PayrollPayment();
            payroll.setEmployeeId(employee.getEmployeeId());
            payroll.setAmount(40000.0 + random.nextInt(70000));
            payroll.setPaymentDate(LocalDate.now().minusDays(random.nextInt(90)));
            payroll.setPaymentMethod(methods[i % methods.length]);
            payroll.setStatus(statuses[i % statuses.length]);
            payrollPaymentRepository.save(payroll);
        }
    }

    private void seedPayments(int count) {
        String[] methods = {"CARD", "WALLET", "STAR_POINTS"};
        String[] statuses = {"COMPLETED", "PENDING", "FAILED"};

        List<Long> userIds = userRepository.findAll().stream()
                .map(u -> u.getUserId())
                .toList();

        if (userIds.isEmpty()) {
            return;
        }

        for (int i = 0; i < count; i++) {
            Payment payment = new Payment();
            payment.setUserId(userIds.get(i % userIds.size()));
            payment.setAmount(4000.0 + random.nextInt(130000));
            payment.setPaymentMethod(methods[i % methods.length]);
            payment.setPaymentStatus(statuses[i % statuses.length]);
            payment.setCurrency("LKR");
            payment.setIdempotencyKey("seed-payment-" + System.currentTimeMillis() + "-" + i);
            paymentRepository.save(payment);
        }
    }
}