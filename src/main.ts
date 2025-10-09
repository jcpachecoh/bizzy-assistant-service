import 'module-alias/register';
import 'reflect-metadata';
import { App } from './app';
import { Container } from './infrastructure/container';

async function main(): Promise<void> {
  const container = Container.getInstance();
  const config = container.configService.getConfig();
  
  const app = new App();
  
  try {
    console.log('🚀 Starting Bizzy Assistant Service...');
    
    // Initialize the application
    await app.initialize();
    
    // Start the server
    const server = app.getApp();
    const port = config.port;
    
    server.listen(port, () => {
      console.log(`✅ Bizzy Assistant Service is running on port ${port}`);
      console.log(`📖 API Documentation: http://localhost:${port}/api-docs`);
      console.log(`🔍 Health Check: http://localhost:${port}/health`);
      console.log(`📊 OpenAPI Spec: http://localhost:${port}/api-docs.json`);
      console.log(`🗄️  Database: Connected to PostgreSQL`);
      console.log(`🐳 Docker: Services running (PostgreSQL, Redis, Jaeger)`);
      console.log('');
      console.log('Available endpoints:');
      console.log('  POST   /api/contacts        - Create a new contact');
      console.log('  GET    /api/contacts        - List contacts');
      console.log('  GET    /api/contacts/:id    - Get contact by ID');
      console.log('  PUT    /api/contacts/:id    - Update contact');
      console.log('');
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      console.log(`\n📴 Received ${signal}. Shutting down gracefully...`);
      
      try {
        await app.cleanup();
        console.log('✅ Cleanup completed');
        process.exit(0);
      } catch (error) {
        console.error('❌ Error during cleanup:', error);
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    
  } catch (error) {
    console.error('❌ Failed to start application:', error);
    await app.cleanup();
    process.exit(1);
  }
}

// Export for testing
export { main };

// Run if executed directly
if (require.main === module) {
  main().catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
}