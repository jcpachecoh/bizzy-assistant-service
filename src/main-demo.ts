#!/usr/bin/env node
/**
 * Bizzy Assistant Service - Main Application Server
 * Full-featured contact management API with PostgreSQL integration
 */

import { App } from './app';
import { Container } from './infrastructure/container';

async function bootstrap(): Promise<void> {
  console.log('🚀 Starting Bizzy Assistant Service...');
  
  try {
    const container = Container.getInstance();
    const config = container.configService.getConfig();
    
    // Initialize application
    const app = new App();
    const expressApp = await app.initialize();
    
    // Start server
    const host = 'localhost';
    const port = config.port;
    
    const server = expressApp.listen(port, host, () => {
      console.log(`
✅ Bizzy Assistant Service is running!

🌐 Server Details:
   • Host: ${host}
   • Port: ${port}
   • Environment: ${config.nodeEnv}
   • Database: ${config.database.url.split('@')[1]}

📋 API Endpoints:
   • Health Check: http://${host}:${port}/health
   • API Root: http://${host}:${port}/api/v1
   • Contact List: GET http://${host}:${port}/api/v1/contacts
   • Create Contact: POST http://${host}:${port}/api/v1/contacts
   • Get Contact: GET http://${host}:${port}/api/v1/contacts/:id
   • Update Contact: PUT http://${host}:${port}/api/v1/contacts/:id

🔧 Features:
   • PostgreSQL database with Prisma ORM
   • RESTful API with proper error handling
   • Rate limiting and security middleware
   • Hexagonal architecture
   • Domain-driven design patterns
   • Comprehensive logging and monitoring
      `);
    });

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);
      
      server.close(async () => {
        console.log('🔌 HTTP server closed');
        
        try {
          await app.cleanup();
          console.log('✅ Application cleanup completed');
          process.exit(0);
        } catch (error) {
          console.error('❌ Error during cleanup:', error);
          process.exit(1);
        }
      });
    };

    // Handle shutdown signals
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    
  } catch (error) {
    console.error('❌ Failed to start application:', error);
    process.exit(1);
  }
}

// Start the application
if (require.main === module) {
  bootstrap().catch((error) => {
    console.error('💥 Application bootstrap failed:', error);
    process.exit(1);
  });
}