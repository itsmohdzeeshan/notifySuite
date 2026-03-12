-- Test data for local testing environment
-- This file is loaded after init-db.sql in testing environment

-- Set search path
SET search_path TO public;

-- Insert test users (if users table exists)
-- INSERT INTO users (email, name, created_at) VALUES 
-- ('test@notifysuite.com', 'Test User', NOW()),
-- ('admin@notifysuite.com', 'Admin User', NOW());

-- Insert test projects (if projects table exists)  
-- INSERT INTO projects (name, slug, user_id, created_at) VALUES
-- ('Test Project', 'test-project', 1, NOW()),
-- ('Demo Project', 'demo-project', 2, NOW());

-- Insert test notifications (if notifications table exists)
-- INSERT INTO notifications (project_id, title, message, created_at) VALUES
-- (1, 'Welcome!', 'Welcome to NotifySuite testing environment', NOW()),
-- (2, 'Test Notification', 'This is a test notification', NOW());

-- Add any other test data your application needs
-- Remember to update this file based on your actual database schema

COMMIT; 