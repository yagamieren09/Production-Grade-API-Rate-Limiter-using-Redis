#!/bin/bash

echo "🚀 Setting up Instant API Rate Limiter..."
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Docker is installed
if command -v docker &> /dev/null; then
    echo -e "${GREEN}✓${NC} Docker found"
    DOCKER_AVAILABLE=true
else
    echo -e "${YELLOW}!${NC} Docker not found (optional)"
    DOCKER_AVAILABLE=false
fi

# Check if Node.js is installed
if command -v node &> /dev/null; then
    echo -e "${GREEN}✓${NC} Node.js found ($(node -v))"
    NODE_AVAILABLE=true
else
    echo -e "${YELLOW}!${NC} Node.js not found"
    NODE_AVAILABLE=false
fi

# Check if Redis is installed
if command -v redis-server &> /dev/null; then
    echo -e "${GREEN}✓${NC} Redis found"
    REDIS_AVAILABLE=true
else
    echo -e "${YELLOW}!${NC} Redis not found (will use Docker)"
    REDIS_AVAILABLE=false
fi

echo ""
echo -e "${BLUE}Choose setup method:${NC}"
echo "1) Docker (recommended)"
echo "2) Manual setup"
read -p "Enter choice [1-2]: " choice

case $choice in
    1)
        if [ "$DOCKER_AVAILABLE" = false ]; then
            echo -e "${YELLOW}Docker is not installed. Please install Docker first.${NC}"
            exit 1
        fi
        
        echo ""
        echo -e "${BLUE}Starting with Docker...${NC}"
        
        # Create .env files if they don't exist
        if [ ! -f backend/.env ]; then
            cp backend/.env.example backend/.env
            echo -e "${GREEN}✓${NC} Created backend/.env"
        fi
        
        # Start services
        docker-compose up -d
        
        echo ""
        echo -e "${GREEN}✅ Setup complete!${NC}"
        echo ""
        echo "Services are now running:"
        echo "  🌐 Backend API:  http://localhost:5000"
        echo "  📊 Dashboard:    http://localhost:3000"
        echo "  💾 Redis:        localhost:6379"
        echo ""
        echo "Default login credentials:"
        echo "  Username: admin"
        echo "  Password: admin123"
        echo ""
        echo "View logs: docker-compose logs -f"
        echo "Stop services: docker-compose down"
        ;;
        
    2)
        if [ "$NODE_AVAILABLE" = false ]; then
            echo -e "${YELLOW}Node.js is not installed. Please install Node.js first.${NC}"
            exit 1
        fi
        
        echo ""
        echo -e "${BLUE}Manual setup...${NC}"
        
        # Backend setup
        echo ""
        echo -e "${BLUE}Setting up backend...${NC}"
        cd backend
        
        if [ ! -f .env ]; then
            cp .env.example .env
            echo -e "${GREEN}✓${NC} Created .env file"
        fi
        
        npm install
        echo -e "${GREEN}✓${NC} Backend dependencies installed"
        
        # Create logs directory
        mkdir -p logs
        
        cd ..
        
        # Frontend setup
        echo ""
        echo -e "${BLUE}Setting up frontend...${NC}"
        cd frontend
        
        npm install
        echo -e "${GREEN}✓${NC} Frontend dependencies installed"
        
        cd ..
        
        echo ""
        echo -e "${GREEN}✅ Setup complete!${NC}"
        echo ""
        echo "To start the application:"
        echo ""
        echo "1. Start Redis (if not running):"
        echo "   redis-server"
        echo ""
        echo "2. Start backend (in backend/ directory):"
        echo "   npm start"
        echo ""
        echo "3. Start frontend (in frontend/ directory):"
        echo "   npm run dev"
        echo ""
        echo "Services will be available at:"
        echo "  🌐 Backend API:  http://localhost:5000"
        echo "  📊 Dashboard:    http://localhost:3000"
        echo ""
        echo "Default login credentials:"
        echo "  Username: admin"
        echo "  Password: admin123"
        ;;
        
    *)
        echo -e "${YELLOW}Invalid choice${NC}"
        exit 1
        ;;
esac
