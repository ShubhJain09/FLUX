import { useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { SITE, supportMailto } from '../../../config/site';
import { InfoLayout } from '../InfoLayout';
import {
  articleSearchText, HELP_ARTICLES, HELP_CATEGORIES, HELP_FAQ, questionSearchText,
  type HelpArticle, type HelpQuestion,
} from './articles';
import styles from './HelpPage.module.css';

const ARTICLE_BY_ID = new Map(HELP_ARTICLES.map(article => [article.id, article]));
const ARTICLE_TEXT = new Map(HELP_ARTICLES.map(article => [article.id, articleSearchText(article)]));
const QUESTION_TEXT = new Map(HELP_FAQ.map(question => [question.id, questionSearchText(question)]));
const FAQ_SECTION_ID = 'faq';
const CONTACT_SECTION_ID = 'contact-support';

/** Every whitespace-separated term must appear somewhere in the text (case-insensitive). */
function matches(text: string, terms: readonly string[]) {
  return terms.every(term => text.includes(term));
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function withEntry(current: ReadonlySet<string>, id: string, isOpen: boolean): ReadonlySet<string> {
  if (current.has(id) === isOpen) return current;
  const next = new Set(current);
  if (isOpen) next.add(id); else next.delete(id);
  return next;
}

function isEntry(id: string) {
  return ARTICLE_BY_ID.has(id) || QUESTION_TEXT.has(id);
}

function entryFromHash() {
  const id = decodeURIComponent(window.location.hash.slice(1));
  return id && isEntry(id) ? id : null;
}

/** Scroll an element into view (instantly under reduced motion) and move focus to its summary. */
function reveal(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  const focusable = target.querySelector<HTMLElement>('summary') ?? target;
  focusable.focus({ preventScroll: true });
}

export function HelpPage() {
  const [query, setQuery] = useState('');
  // A deep link (/help#entering-measurements) opens its entry on first render.
  const [open, setOpen] = useState<ReadonlySet<string>>(() => {
    const id = entryFromHash();
    return new Set(id ? [id] : []);
  });

  const terms = useMemo(() => query.trim().toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const searching = terms.length > 0;
  const articles = useMemo(
    () => HELP_ARTICLES.filter(article => matches(ARTICLE_TEXT.get(article.id)!, terms)), [terms]);
  const questions = useMemo(
    () => HELP_FAQ.filter(question => matches(QUESTION_TEXT.get(question.id)!, terms)), [terms]);
  const categories = HELP_CATEGORIES
    .map(category => ({ ...category, articles: articles.filter(article => article.category === category.id) }))
    .filter(category => category.articles.length > 0);

  const setEntryOpen = (id: string, isOpen: boolean) => setOpen(current => withEntry(current, id, isOpen));

  /** Jump to an article, question or section: clear a filter that hides it, open it, then scroll. */
  const jumpTo = (id: string) => {
    // Commit synchronously so the target exists (and is open) before it is scrolled to and focused.
    flushSync(() => {
      setQuery('');
      if (isEntry(id)) setEntryOpen(id, true);
    });
    history.replaceState(null, '', `#${id}`);
    reveal(id);
  };

  // Scroll to a deep-linked entry once, and follow later hash changes (for example the Back button).
  useEffect(() => {
    const initial = entryFromHash();
    if (initial) reveal(initial);
    const onHashChange = () => {
      const id = entryFromHash();
      if (!id) return;
      flushSync(() => {
        setQuery('');
        setOpen(current => withEntry(current, id, true));
      });
      reveal(id);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const onAnchorClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    jumpTo(id);
  };

  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && query) {
      event.preventDefault();
      setQuery('');
    }
  };

  const status = !searching
    ? `${plural(HELP_ARTICLES.length, 'article')} and ${plural(HELP_FAQ.length, 'question')}`
    : articles.length + questions.length === 0
      ? `No results for “${query.trim()}”`
      : `${plural(articles.length, 'article')} and ${plural(questions.length, 'question')} match “${query.trim()}”`;

  return (
    <InfoLayout
      title="Help Center"
      description="Guides to FLUX Studio: building road networks, entering readings, reading the solver’s results, Discover and Blackout, your account and troubleshooting."
      kicker="Help Center"
      heading="How can we help?"
      intro={<p>Short, exact guides to FLUX Studio and the mathematics behind it. Search, or pick a topic below.</p>}
      wide
    >
      <div className={styles.help}>
        <div className={styles.search} role="search" aria-label="Help articles">
          <label className={styles.searchLabel} htmlFor="help-search">Search help</label>
          <div className={styles.searchField}>
            <svg className={styles.searchIcon} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <circle cx="7.5" cy="7.5" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M12 12 L16.5 16.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            <input
              id="help-search" className={styles.searchInput} type="search" value={query}
              placeholder="Try “blackout”, “password” or “?”" autoComplete="off" spellCheck={false}
              aria-describedby="help-search-status"
              onChange={event => setQuery(event.target.value)} onKeyDown={onSearchKeyDown}
            />
            {query && (
              <button type="button" className={styles.clear} onClick={() => setQuery('')}>Clear</button>
            )}
          </div>
          <p id="help-search-status" className={styles.status} role="status" aria-live="polite">{status}</p>
        </div>

        {/* While searching, results sit directly under the field; the topic index returns when cleared. */}
        {!searching && <nav className={styles.topics} aria-label="Help topics">
          <ol>
            {HELP_CATEGORIES.map((category, index) => {
              const count = HELP_ARTICLES.filter(article => article.category === category.id).length;
              return (
                <li key={category.id}>
                  <a href={`#${category.id}`} onClick={event => onAnchorClick(event, category.id)}>
                    <span className={styles.topicNumber}>{String(index + 1).padStart(2, '0')}</span>
                    <span className={styles.topicTitle}>{category.title}</span>
                    <span className={styles.topicSummary}>{category.summary}</span>
                    <span className={styles.topicCount}>{plural(count, 'article')}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>}

        {searching && categories.length === 0 && questions.length === 0 && (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>No articles match “{query.trim()}”</p>
            <p>Try a different word, <button type="button" className={styles.inlineButton} onClick={() => setQuery('')}>show all articles</button>, or <a href="/contact">contact support</a>.</p>
          </div>
        )}

        {categories.map(category => (
          <section key={category.id} id={category.id} className={styles.category} aria-labelledby={`${category.id}-title`} tabIndex={-1}>
            <header className={styles.categoryHead}>
              <span className={styles.categoryNumber}>
                {String(HELP_CATEGORIES.findIndex(entry => entry.id === category.id) + 1).padStart(2, '0')}
              </span>
              <h2 id={`${category.id}-title`} className={styles.categoryTitle}>{category.title}</h2>
              <p className={styles.categorySummary}>{category.summary}</p>
            </header>
            <ul className={styles.entries}>
              {category.articles.map(article => (
                <li key={article.id}>
                  <ArticleEntry
                    article={article} open={open.has(article.id)}
                    onToggle={isOpen => setEntryOpen(article.id, isOpen)} onJump={onAnchorClick}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}

        {questions.length > 0 && (
          <section id={FAQ_SECTION_ID} className={styles.category} aria-labelledby="faq-title">
            <header className={styles.categoryHead}>
              <span className={styles.categoryNumber}>FAQ</span>
              <h2 id="faq-title" className={styles.categoryTitle}>Frequently asked questions</h2>
              <p className={styles.categorySummary}>Quick answers to what people ask first.</p>
            </header>
            <ul className={styles.entries}>
              {questions.map(question => (
                <li key={question.id}>
                  <QuestionEntry
                    question={question} open={open.has(question.id)}
                    onToggle={isOpen => setEntryOpen(question.id, isOpen)} onJump={onAnchorClick}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        <ContactSupport />
      </div>
    </InfoLayout>
  );
}

type JumpHandler = (event: MouseEvent<HTMLAnchorElement>, id: string) => void;

/**
 * Native <details> keeps the disclosure keyboard- and screen-reader-accessible; `open` is mirrored in
 * React state so search results and related-article links can open entries programmatically.
 */
function ArticleEntry({ article, open, onToggle, onJump }: {
  article: HelpArticle; open: boolean; onToggle: (open: boolean) => void; onJump: JumpHandler;
}) {
  return (
    <details id={article.id} className={styles.entry} open={open}
      onToggle={event => onToggle(event.currentTarget.open)}>
      <summary className={styles.summary}>
        <span className={styles.summaryText}>
          <span className={styles.entryTitle}>{article.title}</span>
          <span className={styles.entrySummary}>{article.summary}</span>
        </span>
        <span className={styles.marker} aria-hidden="true" />
      </summary>
      <div className={styles.answer}>
        {article.steps && (
          <ol className={styles.steps}>{article.steps.map(step => <li key={step}>{step}</li>)}</ol>
        )}
        {article.body.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        <RelatedLinks ids={article.related} onJump={onJump} />
      </div>
    </details>
  );
}

function QuestionEntry({ question, open, onToggle, onJump }: {
  question: HelpQuestion; open: boolean; onToggle: (open: boolean) => void; onJump: JumpHandler;
}) {
  return (
    <details id={question.id} className={styles.entry} open={open}
      onToggle={event => onToggle(event.currentTarget.open)}>
      <summary className={styles.summary}>
        <span className={styles.summaryText}>
          <span className={styles.entryTitle}>{question.question}</span>
        </span>
        <span className={styles.marker} aria-hidden="true" />
      </summary>
      <div className={styles.answer}>
        {question.answer.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        {question.related && <RelatedLinks ids={[question.related]} onJump={onJump} />}
      </div>
    </details>
  );
}

function RelatedLinks({ ids, onJump }: { ids: readonly string[]; onJump: JumpHandler }) {
  const related = ids.map(id => ARTICLE_BY_ID.get(id)).filter(article => article !== undefined);
  if (related.length === 0) return null;
  return (
    <div className={styles.related}>
      <span className={styles.relatedLabel}>Related</span>
      <ul>
        {related.map(article => (
          <li key={article.id}>
            <a href={`#${article.id}`} onClick={event => onJump(event, article.id)}>{article.title}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContactSupport() {
  const mailto = supportMailto('general', 'Help Center question');
  return (
    <section id={CONTACT_SECTION_ID} className={styles.contact} aria-labelledby="contact-support-title">
      <div>
        <p className={styles.contactKicker}>Still stuck?</p>
        <h2 id="contact-support-title" className={styles.contactTitle}>Contact support</h2>
        <p className={styles.contactBody}>
          Tell us what you were doing, what you expected and what happened. Include the scenario or an exported
          network if the question is about a result.
        </p>
      </div>
      <div className={styles.contactActions}>
        <a className={styles.primary} href="/contact">Contact support <span aria-hidden="true">→</span></a>
        <p className={styles.contactNote}>Or email <a href={mailto}>{SITE.supportEmail}</a>.</p>
        <p className={styles.contactNote}>
          Found a bug? Report it on <a href={SITE.issuesUrl} target="_blank" rel="noreferrer">GitHub Issues
          <span className={styles.visuallyHidden}> (opens in a new tab)</span></a>.
          Issues are public: never post passwords, sign-in links, private account data or security
          vulnerabilities there. Report security problems through the contact page instead.
        </p>
      </div>
    </section>
  );
}
