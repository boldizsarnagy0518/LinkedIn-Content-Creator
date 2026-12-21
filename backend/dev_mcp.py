"""Project MCP entry point. Never inherit a personal workspace or hosted URL."""
import os

if __name__ == "__main__":
    os.environ.update(CONTENTOPS_WORKSPACE="development", APP_ENV="development", MCP_PORT="8001")
    from app.mcp_server import main

    main()
