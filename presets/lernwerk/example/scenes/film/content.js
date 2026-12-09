// Every word the film shows, in one place. The example is made up for the lesson: a company's
// customer survey and the summary ChatGPT might write from it. Nothing here is a real result.

export const COURSE = 'Prompting ChatGPT';

/** The four parts of the briefing, in the order the lessons add them. */
export const PARTS = [
  { id: 'goal', colour: 'c-pink', tag: 'Goal', text: 'Summarize our customer survey so the leadership team can decide what to fix first.' },
  { id: 'context', colour: 'c-green', tag: 'Context', text: 'They haven’t seen the data and have five minutes.' },
  { id: 'output', colour: 'c-amber', tag: 'Output', text: 'Five bullets, plain language, under 120 words. End with one recommendation.' },
  { id: 'bounds', colour: 'c-violet', tag: 'Boundaries', text: 'Use only numbers from the report, and flag anything it doesn’t cover.' },
];

export const FILE = { name: 'Customer-survey-Q3.pdf', kind: 'PDF · 40 pages' };

/** The lessons: a number, the part's name, a headline and one line under it. */
export const LESSONS = [
  { tag: 'Goal', colour: 'c-pink', head: 'Describe the result', sub: 'What you need, and what it is for', extra: 'The result, not the steps' },
  { tag: 'Context', colour: 'c-green', head: 'Add useful context', sub: 'The material, and what changes the answer', extra: 'What you’d give a new colleague' },
  { tag: 'Output', colour: 'c-amber', head: 'Describe the finished answer', sub: 'Format, length, level of detail', extra: 'Not sure yet? Say how you’ll use it' },
  { tag: 'Boundaries', colour: 'c-violet', head: 'Set one or two boundaries', sub: 'For the mistakes that would really hurt', extra: 'A limit, not a rulebook' },
  { tag: 'Follow up', colour: 'c-ink', head: 'Improve it with follow-ups', sub: 'Read the answer, then say what to change', extra: 'The first prompt can be rough' },
];

/** The weak prompt and what it gets. */
export const WEAK = {
  prompt: 'Summarize this.',
  answer: `
    <p>This report presents the results of a customer survey conducted in the third quarter. It covers a wide range of topics, including onboarding, customer support, pricing and the mobile app.</p>
    <p>Overall, the findings paint a mixed picture. While many customers report a positive experience, others point to challenges that may affect satisfaction.</p>
    <p>The report also highlights a number of trends that could be relevant for future planning, and it includes detailed tables for each section.</p>
    <p>In conclusion, the survey offers valuable insights. Further analysis may help to determine priorities.</p>`,
};

/** What the briefing gets: five bullets, under 120 words, one recommendation, one flagged gap. */
export const ANSWER = `
  <h4>Customer survey Q3: what to fix first</h4>
  <ul>
    <li><strong>Onboarding is the top complaint.</strong> 41% needed help in week one.</li>
    <li><strong>Support is a strength.</strong> Satisfaction rose from 78% to 84%.</li>
    <li><strong>Price is not the problem.</strong> Only 9% named it as a reason to leave.</li>
    <li><strong>The mobile app lost ground.</strong> Ratings fell after the June update.</li>
    <li><span class="lw-mark c-violet" id="gap"><strong>Not in the report:</strong> results by region.</span></li>
  </ul>
  <p id="rec"><strong>Recommendation:</strong> fix onboarding first.</p>`;

/** The follow-ups and what each one changes. */
export const FOLLOW = [
  {
    prompt: 'Put the numbers in a table.',
    answer: `
      <table class="lw-table">
        <tr><th>Area</th><th>Number</th><th>What it means</th></tr>
        <tr><td>Onboarding</td><td>41% needed help</td><td>Top complaint</td></tr>
        <tr><td>Support</td><td>78% → 84% satisfied</td><td>A strength</td></tr>
        <tr><td>Price</td><td>9% named it</td><td>Not the problem</td></tr>
      </table>`,
  },
  {
    prompt: 'Make the recommendation more direct.',
    answer: '<p><strong>Recommendation:</strong> Fix onboarding this quarter. Everything else can wait.</p>',
  },
];

/** The plus menu's rows. The first row's wording is the signed-in one from OpenAI's help page;
    logged out, the live menu offers photos only. */
export const MENU = [
  { icon: 'clip', label: 'Add photos & files' },
  { icon: 'globe', label: 'Web search' },
  { icon: 'search', label: 'Deep research' },
];

// As read on chatgpt.com on 2026-12-08: the greeting of a new chat, the empty input, and the line
// that stands at the end of a conversation.
export const GREETING = 'What are you working on?';
export const PLACEHOLDER = 'Ask ChatGPT';
export const DISCLAIMER = 'ChatGPT is AI and can make mistakes.';

/** The recap: one question per part. */
export const RECAP = [
  { colour: 'c-pink', label: 'Goal', text: 'What do I need, and what for?' },
  { colour: 'c-green', label: 'Context', text: 'What does ChatGPT need to know?' },
  { colour: 'c-amber', label: 'Output', text: 'What should the finished answer look like?' },
  { colour: 'c-violet', label: 'Boundaries', text: 'What must not go wrong?' },
  { colour: 'c-ink', label: 'Follow up', text: 'Then improve the answer' },
];

export const END = { line: 'Good prompting is a good briefing', sub: 'Prompting ChatGPT · The basics' };
