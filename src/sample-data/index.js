// Sample data for tests, the eval script and the "Load sample data" button.
// A fictional SaaS engineering team: 10 ADR pages (Confluence storage format) and
// 20 Jira-style issues, each with the verdict a careful human would give.
// Owners are role titles only. Links use example.com, a domain reserved for examples.
import decisionPages from './decision-pages.json' with { type: 'json' };
import issues from './issues.json' with { type: 'json' };

export { decisionPages, issues };
