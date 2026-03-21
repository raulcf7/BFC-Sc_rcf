"""
Shared Selenium driver setup for Scoresway scraping.
Provides a configured Chrome driver with anti-bot-detection measures.
"""

from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from webdriver_manager.chrome import ChromeDriverManager
import time


def create_driver(headless=True):
    """
    Create a Selenium Chrome driver with anti-detection options.
    headless=False (visible) is recommended for Scoresway since it's less
    likely to be flagged as a bot.
    """
    options = Options()

    # Anti-detection flags
    options.add_argument("--disable-blink-features=AutomationControlled")
    options.add_experimental_option("excludeSwitches", ["enable-automation"])
    options.add_experimental_option("useAutomationExtension", False)

    # General setup
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--window-size=1920,1080")
    options.add_argument(
        "user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    )

    if headless:
        options.add_argument("--headless=new")

    service = Service(ChromeDriverManager().install())
    driver = webdriver.Chrome(service=service, options=options)

    # Remove webdriver flag from navigator
    driver.execute_cdp_cmd("Page.addScriptToEvaluateOnNewDocument", {
        "source": "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
    })

    driver.implicitly_wait(5)
    return driver


def accept_cookies(driver):
    """Accept cookie consent if present."""
    try:
        btns = driver.find_elements(By.XPATH,
            "//button[contains(text(),'Accept') or contains(text(),'Aceptar') or contains(text(),'Accept all')]"
        )
        if btns:
            btns[0].click()
            time.sleep(1)
    except Exception:
        pass


def wait_for_page(driver, seconds=5):
    """Wait for the page to finish loading."""
    time.sleep(seconds)


def enable_network_capture(driver):
    """Enable Chrome DevTools Protocol network logging to capture API calls."""
    driver.execute_cdp_cmd("Network.enable", {})


def get_network_requests(driver):
    """Get captured network request URLs (requires Network.enable first)."""
    try:
        logs = driver.get_log("performance")
        urls = []
        import json
        for entry in logs:
            try:
                msg = json.loads(entry["message"])["message"]
                if msg["method"] == "Network.requestWillBeSent":
                    url = msg["params"]["request"]["url"]
                    urls.append(url)
            except Exception:
                pass
        return urls
    except Exception:
        return []
