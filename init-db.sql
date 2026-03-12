-- Create database if it doesn't exist
SELECT 'CREATE DATABASE notifysuite'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'notifysuite')\gexec

-- Connect to the database
\c notifysuite;

-- Create schema if it doesn't exist
CREATE SCHEMA IF NOT EXISTS public;

-- Set search path
SET search_path TO public;
