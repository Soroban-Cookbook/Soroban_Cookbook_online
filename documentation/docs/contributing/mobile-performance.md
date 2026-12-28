# Mobile Performance

Performance is monitored manually to ensure the Soroban Cookbook remains fast and accessible. We do not currently enforce automated Lighthouse budgets in CI.

## How to check performance

To audit the site's performance, use Chrome DevTools:

1. Open the site in Chrome.
2. Open **DevTools** (F12).
3. Navigate to the **Lighthouse** tab.
4. Select **Mobile** as the device mode.
5. Select the **Performance** category (and others as desired).
6. Click **Analyze page load**.

## Targets

We aim for the following thresholds (based on Core Web Vitals):

- **LCP (Largest Contentful Paint):** < 2.5s
- **FCP (First Contentful Paint):** < 1.8s
- **CLS (Cumulative Layout Shift):** < 0.1
- **TBT (Total Blocking Time):** < 200ms

## Reporting

If you notice a significant regression in performance during development, please open an issue or include performance metrics in your Pull Request description.