#!/usr/bin/env python3
import psycopg2
import sys

# Database connection parameters
db_config = {
    'host': 'aws-1-ap-southeast-1.pooler.supabase.com',
    'port': 6543,
    'database': 'postgres',
    'user': 'postgres.vgnddlqlmmiyrzdabxqi',
    'password': 'H8eamMziP6dwWIXl',
    'sslmode': 'require'
}

# SQL to insert demo users (matching the mock_data_srilanka.sql)
users_sql = """
INSERT INTO users (user_id, full_name, email, password, role, account_status, created_at)
OVERRIDING SYSTEM VALUE
VALUES
  (100, 'Amal Perera',          'amal.perera@tourism.lk',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'TRAVELER', 'ACTIVE', NOW()),
  (101, 'Dilani Silva',         'dilani.silva@tourism.lk',  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'GUIDE',    'ACTIVE', NOW()),
  (102, 'Kasun Jayawardena',    'kasun.rider@tourism.lk',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'RIDER',    'ACTIVE', NOW()),
  (103, 'Nimal Fernando',       'nimal.admin@tourism.lk',   '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'ADMIN',    'ACTIVE', NOW()),
  (104, 'Priya Wickramasinghe', 'priya.provider@tourism.lk','$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'PROVIDER', 'ACTIVE', NOW())
ON CONFLICT (user_id) DO NOTHING;
"""

try:
    # Connect to the database
    conn = psycopg2.connect(**db_config)
    cursor = conn.cursor()
    
    print("Connected to database successfully")
    
    # Execute the user insertion
    cursor.execute(users_sql)
    conn.commit()
    
    # Check how many users were inserted
    cursor.execute("SELECT COUNT(*) FROM users WHERE user_id IN (100, 101, 102, 103, 104);")
    count = cursor.fetchone()[0]
    
    print(f"✓ Demo users created successfully. Total demo users: {count}")
    
    # List the inserted users
    cursor.execute("SELECT user_id, email, role FROM users WHERE user_id IN (100, 101, 102, 103, 104) ORDER BY user_id;")
    users = cursor.fetchall()
    
    print("\nInserted users:")
    for user_id, email, role in users:
        print(f"  {user_id}: {email} ({role})")
    
    print("\n✓ Database seeding completed successfully!")
    print("\nLogin credentials:")
    print("  Email: nimal.admin@tourism.lk")
    print("  Password: Password@123")
    
    cursor.close()
    conn.close()
    
except Exception as e:
    print(f"✗ Error: {e}", file=sys.stderr)
    sys.exit(1)
