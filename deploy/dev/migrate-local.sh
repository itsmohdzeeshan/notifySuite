#!/bin/bash

# Local Migration Script for NotifySuite
# This script helps manage database migrations locally

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-5433}
DB_USERNAME=${DB_USERNAME:-postgres}
DB_PASSWORD=${DB_PASSWORD:-postgres}
DB_NAME=${DB_NAME:-notifysuite_dev}

log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}✅ $1${NC}"
}

error() {
    echo -e "${RED}❌ $1${NC}"
    exit 1
}

warn() {
    echo -e "${YELLOW}⚠️ $1${NC}"
}

# Check if database is running
check_database() {
    log "Checking database connection..."
    if ! PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USERNAME -d $DB_NAME -c "SELECT 1;" > /dev/null 2>&1; then
        error "Database is not running or not accessible. Please start the database first with: docker compose -f deploy/dev/docker-compose.dev.yml up -d postgres"
    fi
    success "Database connection successful"
}

# Generate new migration
generate_migration() {
    local name=$1
    if [ -z "$name" ]; then
        error "Migration name is required. Usage: $0 generate <migration_name>"
    fi
    
    log "Generating migration: $name"
    cd ../../backend
    
    DB_HOST=$DB_HOST DB_PORT=$DB_PORT DB_USERNAME=$DB_USERNAME DB_PASSWORD=$DB_PASSWORD DB_NAME=$DB_NAME DB_SSL=false npm run migration:generate -- src/migrations/$name
    
    success "Migration generated successfully"
}

# Run migrations
run_migrations() {
    log "Running database migrations..."
    cd ../../backend
    
    DB_HOST=$DB_HOST DB_PORT=$DB_PORT DB_USERNAME=$DB_USERNAME DB_PASSWORD=$DB_PASSWORD DB_NAME=$DB_NAME DB_SSL=false npm run migration:run
    
    success "Migrations completed successfully"
}

# Revert last migration
revert_migration() {
    log "Reverting last migration..."
    cd ../../backend
    
    DB_HOST=$DB_HOST DB_PORT=$DB_PORT DB_USERNAME=$DB_USERNAME DB_PASSWORD=$DB_PASSWORD DB_NAME=$DB_NAME DB_SSL=false npm run migration:revert
    
    success "Migration reverted successfully"
}

# Show migration status
show_status() {
    log "Checking migration status..."
    cd ../../backend
    
    DB_HOST=$DB_HOST DB_PORT=$DB_PORT DB_USERNAME=$DB_USERNAME DB_PASSWORD=$DB_PASSWORD DB_NAME=$DB_NAME DB_SSL=false npm run typeorm -- migration:show -d src/config/typeorm.config.ts
}

# Reset database (WARNING: This will delete all data)
reset_database() {
    warn "This will delete ALL data in the database. Are you sure? (y/N)"
    read -r response
    if [[ "$response" =~ ^[Yy]$ ]]; then
        log "Resetting database..."
        cd ../../backend
        
        # Drop all tables
        PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USERNAME -d $DB_NAME -c "
            DO \$\$ DECLARE
                r RECORD;
            BEGIN
                FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
                    EXECUTE 'DROP TABLE IF EXISTS ' || quote_ident(r.tablename) || ' CASCADE';
                END LOOP;
            END \$\$;
        "
        
        # Run migrations
        run_migrations
        
        success "Database reset and migrations applied"
    else
        log "Database reset cancelled"
    fi
}

# Show help
show_help() {
    echo "NotifySuite Local Migration Script"
    echo ""
    echo "Usage: $0 <command> [options]"
    echo ""
    echo "Commands:"
    echo "  generate <name>    Generate a new migration with the given name"
    echo "  run               Run all pending migrations"
    echo "  revert            Revert the last migration"
    echo "  status            Show migration status"
    echo "  reset             Reset database and run all migrations (WARNING: deletes all data)"
    echo "  help              Show this help message"
    echo ""
    echo "Environment variables:"
    echo "  DB_HOST           Database host (default: localhost)"
    echo "  DB_PORT           Database port (default: 5433)"
    echo "  DB_USERNAME       Database username (default: postgres)"
    echo "  DB_PASSWORD       Database password (default: postgres)"
    echo "  DB_NAME           Database name (default: notifysuite_dev)"
    echo ""
    echo "Examples:"
    echo "  $0 generate AddUserPreferences"
    echo "  $0 run"
    echo "  $0 status"
}

# Main script logic
main() {
    case "${1:-help}" in
        "generate")
            check_database
            generate_migration "$2"
            ;;
        "run")
            check_database
            run_migrations
            ;;
        "revert")
            check_database
            revert_migration
            ;;
        "status")
            check_database
            show_status
            ;;
        "reset")
            check_database
            reset_database
            ;;
        "help"|*)
            show_help
            ;;
    esac
}

# Run main function with all arguments
main "$@"
