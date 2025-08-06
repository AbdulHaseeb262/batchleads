
const puppeteer = require('puppeteer-core');

(async () => {
  try {
    // Replace with the actual URL of the page where the scrape button is located
    const pageToScrape = 'http://localhost:3000/admin';

    // Replace with the path to your Chrome executable.
    // Common paths:
    // Windows: 'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
    // macOS: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    // Linux: '/usr/bin/google-chrome'
    const executablePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

    // To connect to an existing session, you need to launch Chrome with a debugging port.
    // For example, from your terminal:
    // "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222
    // You can also add a user data directory to keep the session separate:
    // "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir=C:\Chrome-debug-session

    const browser = await puppeteer.connect({
      browserURL: 'http://127.0.0.1:9222',
      executablePath,
    });

    const page = await browser.newPage();
    await page.goto(pageToScrape, { waitUntil: 'networkidle2' });

    // Replace with a selector that uniquely identifies your scrape button.
    // For example, if your button has an ID: '#scrape-button'
    // Or a unique class: '.scrape-button-class'
    const scrapeButtonSelector = 'button'; 

    await page.waitForSelector(scrapeButtonSelector);
    await page.click(scrapeButtonSelector);

    console.log('Scrape button clicked!');

    // The browser connection will remain open. 
    // If you want to close the connection after scraping, uncomment the following line:
    // await browser.disconnect();

  } catch (error) {
    console.error('An error occurred:', error);
  }
})();

