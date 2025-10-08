/**
 * Bizzy Assistant Service - Main Application
 * This is a working, runnable version that demonstrates the core business logic
 */

// Import the working demo
import { runDemo } from './demo';

async function main(): Promise<void> {
  console.log('🚀 Starting Bizzy Assistant Service...');
  
  try {
    // Run the demo to show functionality
    await runDemo();
    
    console.log('\n✅ Bizzy Assistant Service is working!');
    console.log('📋 Core features demonstrated:');
    console.log('  • Contact creation with validation');
    console.log('  • Contact updates and versioning');
    console.log('  • Duplicate prevention');
    console.log('  • Domain-driven design patterns');
    console.log('  • Hexagonal architecture principles');
    console.log('  • Result pattern for error handling');
    console.log('  • Value objects for type safety');
    
  } catch (error) {
    console.error('❌ Application failed:', error);
    process.exit(1);
  }
}

// Export for testing
export { main };

// Run if executed directly
if (require.main === module) {
  main().catch((error) => {
    console.error('❌ Failed to start application:', error);
    process.exit(1);
  });
}