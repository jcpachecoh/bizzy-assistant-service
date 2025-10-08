import { logger } from '../../src/shared/observability';

// Global test setup
beforeAll(async () => {
  // Initialize test environment
  process.env.NODE_ENV = 'test';
  
  // Start any global services needed for integration tests
  logger.info('🧪 Setting up integration test environment');
});

afterAll(async () => {
  // Cleanup global resources
  logger.info('🧪 Tearing down integration test environment');
});

// Global test timeout
jest.setTimeout(30000);

// Helper to wait for async operations
export const sleep = (ms: number): Promise<void> => 
  new Promise(resolve => setTimeout(resolve, ms));

// Test utilities
export const createTestId = (): string => 
  `test-${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;