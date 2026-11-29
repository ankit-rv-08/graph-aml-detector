"""
Database Connection Manager for Neo4j AuraDB.
Handles driver lifecycle, connection pooling, and connectivity verification.
"""

import os
import logging
from typing import Optional
from dotenv import load_dotenv, find_dotenv
from neo4j import GraphDatabase, Driver, Session

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.db")

# Load environment variables from nearest .env (checks current directory and parent directories)
load_dotenv(find_dotenv(), override=True)

NEO4J_URI = os.getenv("NEO4J_URI", "neo4j+s://your-instance.databases.neo4j.io")
NEO4J_USERNAME = os.getenv("NEO4J_USERNAME", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "")

_driver: Optional[Driver] = None


def get_db_driver() -> Driver:
    """
    Returns a singleton instance of the Neo4j GraphDatabase Driver.
    Initializes driver with optimal connection pooling parameters.
    """
    global _driver
    if _driver is None:
        if not NEO4J_URI or not NEO4J_PASSWORD:
            raise ValueError(
                "Missing Neo4j connection parameters. Ensure NEO4J_URI and "
                "NEO4J_PASSWORD are set in your .env file."
            )
        try:
            logger.info("Initializing Neo4j Driver for URI: %s", NEO4J_URI)
            _driver = GraphDatabase.driver(
                NEO4J_URI,
                auth=(NEO4J_USERNAME, NEO4J_PASSWORD),
                max_connection_lifetime=30 * 60,  # 30 minutes
                max_connection_pool_size=50,
                connection_acquisition_timeout=60.0
            )
            # Verify connectivity immediately
            _driver.verify_connectivity()
            logger.info("Successfully connected and authenticated with Neo4j AuraDB.")
        except Exception as exc:
            logger.error("Failed to connect to Neo4j database: %s", exc)
            if _driver is not None:
                _driver.close()
                _driver = None
            raise exc
    return _driver


def close_db_driver() -> None:
    """Closes the active Neo4j driver and releases connection pools."""
    global _driver
    if _driver is not None:
        logger.info("Closing Neo4j Driver...")
        _driver.close()
        _driver = None
        logger.info("Neo4j Driver closed successfully.")


def get_session(database: Optional[str] = None) -> Session:
    """Acquires a new database session from the driver pool."""
    driver = get_db_driver()
    if database:
        return driver.session(database=database)
    return driver.session()


def verify_connection() -> bool:
    """
    Verifies that the Neo4j instance is reachable and accepts queries.
    Returns True on success, False otherwise.
    """
    try:
        driver = get_db_driver()
        with driver.session() as session:
            result = session.run("RETURN 1 AS ping")
            record = result.single()
            return record is not None and record["ping"] == 1
    except Exception as exc:
        logger.warning("Neo4j connectivity check failed: %s", exc)
        return False


if __name__ == "__main__":
    print("Testing Neo4j Connection...")
    if verify_connection():
        print("✅ Neo4j connection verified successfully!")
    else:
        print("❌ Could not connect to Neo4j. Please verify your credentials in .env")
