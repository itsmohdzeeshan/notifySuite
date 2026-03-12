# 🧪 Backend Testing & Load Testing Guide

This guide covers comprehensive testing of the NotifySuite backend, including mock data generation, load testing, and performance monitoring.

## 📋 Prerequisites

1. **Database Setup**: Ensure PostgreSQL and Redis are running
2. **Environment**: Set up your `.env` file with proper database connections
3. **Dependencies**: All required packages are installed

## 🚀 Quick Start

### 1. Generate Mock Data
```bash
# Small dataset (5 tenants, 200 subscribers each)
npm run test:mock-data small

# Medium dataset (20 tenants, 500 subscribers each)  
npm run test:mock-data medium

# Large dataset (50 tenants, 1000 subscribers each)
npm run test:mock-data large
```

### 2. Run Performance Tests
```bash
# Run all performance tests
npm run test:performance

# Run load tests
npm run test:load light    # 30 seconds, 10 jobs/sec
npm run test:load medium   # 60 seconds, 50 jobs/sec  
npm run test:load heavy    # 120 seconds, 100 jobs/sec
```

### 3. Monitor Queues in Real-time
```bash
# Monitor with 5-second intervals
npm run test:monitor

# Monitor with custom interval (2 seconds)
npm run test:monitor 2000
```

### 4. Run Complete Test Suite
```bash
# Generate data + performance tests + light load test
npm run test:all
```

## 📊 Test Scenarios

### Mock Data Scenarios

| Scenario | Tenants | Projects/Tenant | Subscribers/Project | Campaigns/Project | Events/Campaign |
|----------|---------|-----------------|-------------------|------------------|-----------------|
| **Small** | 5 | 2 | 100 | 10 | 50 |
| **Medium** | 20 | 3 | 500 | 20 | 100 |
| **Large** | 50 | 5 | 1000 | 50 | 200 |

### Load Test Scenarios

| Test Type | Duration | Concurrency | Jobs/Sec | Description |
|-----------|----------|-------------|----------|-------------|
| **Light** | 30s | 5 | 10 | Basic functionality test |
| **Medium** | 60s | 10 | 50 | Moderate load test |
| **Heavy** | 120s | 20 | 100 | High load stress test |

## 🔍 What Gets Tested

### 1. **Queue System Testing**
- ✅ Multi-tenant queue isolation
- ✅ Subscription-based concurrency limits
- ✅ Rate limiting per tenant tier
- ✅ Job processing performance
- ✅ Error handling and recovery

### 2. **Database Performance**
- ✅ Query execution times
- ✅ Index effectiveness
- ✅ Connection pool usage
- ✅ Complex join queries
- ✅ Batch operations

### 3. **Caching System**
- ✅ Redis cache operations
- ✅ Cache hit/miss rates
- ✅ Memory usage optimization
- ✅ Cache invalidation

### 4. **Memory Management**
- ✅ Garbage collection efficiency
- ✅ Memory leak detection
- ✅ Resource cleanup
- ✅ Heap usage monitoring

### 5. **Multi-tenant Isolation**
- ✅ Tenant data separation
- ✅ Queue isolation
- ✅ Resource allocation
- ✅ Performance per tenant

## 📈 Monitoring & Metrics

### Real-time Queue Monitoring
The queue monitor shows:
- **Per-tenant statistics**: Waiting, active, completed, failed jobs
- **Throughput**: Jobs processed per second
- **Error rates**: Failed job percentages
- **Concurrency**: Current worker limits per tenant
- **Subscription tiers**: Plan-based resource allocation

### Performance Metrics
- **Response times**: Average, min, max processing times
- **Throughput**: Total jobs processed per second
- **Error rates**: Success/failure percentages
- **Memory usage**: Heap utilization and GC efficiency
- **Database performance**: Query execution times

## 🛠️ Custom Testing

### Custom Load Test
```typescript
// Modify src/scripts/load-test.ts
const customConfig = {
  duration: 300,        // 5 minutes
  concurrency: 50,      // 50 concurrent workers
  jobsPerSecond: 200,   // 200 jobs per second
  tenantIds: ['tenant-1', 'tenant-2'], // Specific tenants
};
```

### Custom Mock Data
```typescript
// Modify src/scripts/generate-mock-data.ts
const customConfig = {
  tenants: 100,
  projectsPerTenant: 10,
  subscribersPerProject: 2000,
  campaignsPerProject: 100,
  eventsPerCampaign: 500,
};
```

## 🎯 Expected Performance Benchmarks

### Queue Performance
- **Light Load**: < 100ms average response time
- **Medium Load**: < 200ms average response time  
- **Heavy Load**: < 500ms average response time
- **Error Rate**: < 1% under normal conditions

### Database Performance
- **Simple Queries**: < 10ms
- **Complex Joins**: < 100ms
- **Batch Operations**: < 1000ms for 1000 records
- **Index Usage**: > 95% query coverage

### Memory Performance
- **Heap Usage**: < 80% of available memory
- **GC Frequency**: Every 30-60 seconds
- **Memory Leaks**: 0 detected
- **Cache Hit Rate**: > 90%

## 🚨 Troubleshooting

### Common Issues

1. **"No tenants found"**
   ```bash
   # Generate mock data first
   npm run test:mock-data small
   ```

2. **Redis connection errors**
   ```bash
   # Check Redis is running
   redis-cli ping
   ```

3. **Database connection errors**
   ```bash
   # Check PostgreSQL is running
   psql -U your_user -d your_db -c "SELECT 1;"
   ```

4. **Memory issues during large tests**
   ```bash
   # Increase Node.js memory limit
   NODE_OPTIONS="--max-old-space-size=8192" npm run test:load heavy
   ```

### Performance Optimization

1. **Slow queue processing**
   - Check Redis performance
   - Verify subscription limits
   - Monitor worker concurrency

2. **High memory usage**
   - Run garbage collection
   - Check for memory leaks
   - Optimize batch sizes

3. **Database bottlenecks**
   - Verify indexes are created
   - Check connection pool settings
   - Monitor query execution plans

## 📝 Test Results Interpretation

### Good Performance Indicators
- ✅ Low error rates (< 1%)
- ✅ Consistent response times
- ✅ High cache hit rates (> 90%)
- ✅ Stable memory usage
- ✅ Proper tenant isolation

### Warning Signs
- ⚠️ Increasing error rates
- ⚠️ Degrading response times
- ⚠️ Memory usage growing over time
- ⚠️ Queue backlogs building up
- ⚠️ Database connection timeouts

### Critical Issues
- ❌ Error rates > 5%
- ❌ Response times > 1 second
- ❌ Memory leaks detected
- ❌ Queue processing stopped
- ❌ Database deadlocks

## 🔄 Continuous Testing

### Automated Testing Pipeline
```bash
# Add to your CI/CD pipeline
npm run test:all
```

### Scheduled Performance Monitoring
```bash
# Run every hour
0 * * * * cd /path/to/backend && npm run test:performance
```

### Load Testing Before Deployments
```bash
# Pre-deployment load test
npm run test:load heavy
```

## 📚 Additional Resources

- **Queue Management**: Check `src/modules/queue/tenant-queue-manager.service.ts`
- **Caching Strategy**: Review `src/common/services/query-cache.service.ts`
- **Memory Management**: See `src/common/services/memory-manager.service.ts`
- **Database Optimization**: Check entity indexes in `src/modules/*/entities/`

---

**Happy Testing! 🎉**

For questions or issues, check the logs in `backend/logs/` or review the test output for detailed error messages.

