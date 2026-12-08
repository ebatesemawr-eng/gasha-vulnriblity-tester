import React, { useState, useEffect, useMemo } from 'react';
import { getNews } from './scanApi.js';
import {
  Search,
  RotateCw,
  ExternalLink,
  ShieldAlert,
  Clock,
  Radio,
  Bug,
  Lock,
  Globe2,
  X,
  Newspaper,
  Flame,
  CheckCircle2,
} from 'lucide-react';

const CATEGORY_COLORS = {
  'Ransomware': { bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.4)', text: '#F87171' },
  'Malware': { bg: 'rgba(249, 115, 22, 0.15)', border: 'rgba(249, 115, 22, 0.4)', text: '#FB923C' },
  'Vulnerabilities & Exploits': { bg: 'rgba(168, 85, 247, 0.15)', border: 'rgba(168, 85, 247, 0.4)', text: '#C084FC' },
  'Breaches & Cyber Attacks': { bg: 'rgba(6, 182, 212, 0.15)', border: 'rgba(6, 182, 212, 0.4)', text: '#38BDF8' },
  'Nation-State Threats': { bg: 'rgba(236, 72, 153, 0.15)', border: 'rgba(236, 72, 153, 0.4)', text: '#F472B6' },
  'Hacking Intel': { bg: 'rgba(59, 130, 246, 0.15)', border: 'rgba(59, 130, 246, 0.4)', text: '#60A5FA' },
};

export default function NewsFeed({ t, lang }) {
  const [articles, setArticles] = useState(() => {
    try {
      const cached = localStorage.getItem('gasha_news_cache');
      return cached ? JSON.parse(cached) : [];
    } catch (e) {
      return [];
    }
  });
  const [loading, setLoading] = useState(articles.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [lastUpdated, setLastUpdated] = useState(null);

  const categories = [
    'All',
    'Malware',
    'Ransomware',
    'Vulnerabilities & Exploits',
    'Breaches & Cyber Attacks',
    'Nation-State Threats',
    'Hacking Intel',
  ];

  async function fetchNews(isRefresh = false) {
    if (isRefresh) {
      setRefreshing(true);
    } else if (articles.length === 0) {
      setLoading(true);
    }
    setError(null);

    try {
      const res = await getNews({ refresh: isRefresh });
      if (res && res.articles && Array.isArray(res.articles)) {
        setArticles(res.articles);
        setLastUpdated(new Date().toLocaleTimeString());
        try {
          localStorage.setItem('gasha_news_cache', JSON.stringify(res.articles));
        } catch (e) {}
      } else {
        throw new Error('Invalid news payload received.');
      }
    } catch (err) {
      console.error('Failed to load security news:', err);
      setError(err.message || 'Could not connect to the news feed API.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    fetchNews();
  }, []);

  const filteredArticles = useMemo(() => {
    return articles.filter((item) => {
      const matchesCat =
        activeCategory === 'All' ||
        (item.category && item.category.toLowerCase() === activeCategory.toLowerCase());
      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        (item.description && item.description.toLowerCase().includes(query));
      return matchesCat && matchesSearch;
    });
  }, [articles, activeCategory, search]);

  const featured = filteredArticles.length > 0 ? filteredArticles[0] : null;
  const gridArticles = featured ? filteredArticles.slice(1) : [];

  return (
    <div className="news-feed-container">
      {/* Top Threat Intel Header Bar */}
      <div className="news-hero-banner">
        <div className="news-hero-left">
          <div className="live-status-pill">
            <span className="live-pulse" />
            <Radio size={14} className="live-icon" />
            <span className="live-text">THREAT INTELLIGENCE FEED</span>
            <span className="source-tag">• THE HACKER NEWS</span>
          </div>
          <h3 className="news-feed-headline">Cybersecurity Advisories &amp; Threat Intelligence</h3>
          <p className="news-feed-sub">
            Curated security reporting tracking vulnerability disclosures, ransomware activity, malware campaigns, and data breaches.
          </p>
        </div>

        <div className="news-hero-actions">
          <button
            className="btn s news-refresh-btn"
            type="button"
            onClick={() => fetchNews(true)}
            disabled={refreshing || loading}
            title="Refresh latest security advisories"
          >
            <RotateCw size={15} className={refreshing ? 'spin-anim' : ''} />
            <span>{refreshing ? 'Syncing...' : 'Refresh Feed'}</span>
          </button>
          {lastUpdated && <span className="last-sync-time">Updated {lastUpdated}</span>}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="news-controls-card">
        <div className="news-search-box">
          <Search size={18} className="search-ico" />
          <input
            type="text"
            placeholder="Search CVEs, vulnerabilities, ransomware, advisories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              className="clear-search-btn"
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="news-category-pills">
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                className={`cat-pill ${isActive ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat === 'All' && <Flame size={14} style={{ marginRight: 6 }} />}
                {cat === 'Ransomware' && <Lock size={13} style={{ marginRight: 6 }} />}
                {cat === 'Vulnerabilities & Exploits' && <Bug size={13} style={{ marginRight: 6 }} />}
                {cat === 'Breaches & Cyber Attacks' && <ShieldAlert size={13} style={{ marginRight: 6 }} />}
                {cat === 'Hacking Intel' ? 'Security Intel' : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error notification if any */}
      {error && (
        <div className="news-alert-box" role="alert">
          <ShieldAlert size={20} color="#F87171" />
          <div className="news-alert-content">
            <strong>Feed Synchronization Warning</strong>
            <p>{error} (Showing cached threat intelligence if available)</p>
          </div>
          <button className="btn s" type="button" onClick={() => fetchNews(true)}>
            Retry Connection
          </button>
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && articles.length === 0 && (
        <div className="news-skeletons">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="news-card skeleton-card">
              <div className="skeleton-img" />
              <div className="skeleton-body">
                <div className="skeleton-line sm" />
                <div className="skeleton-line lg" />
                <div className="skeleton-line md" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Zero results state */}
      {!loading && filteredArticles.length === 0 && (
        <div className="news-empty-state">
          <Newspaper size={44} color="var(--text2)" />
          <h4>No matching advisories found</h4>
          <p>Try searching with another keyword or switching to a different threat category.</p>
          <button
            className="btn s"
            type="button"
            onClick={() => {
              setSearch('');
              setActiveCategory('All');
            }}
          >
            Clear Filters
          </button>
        </div>
      )}

      {/* Featured Top Breaking News Story */}
      {!loading && featured && (
        <article className="featured-news-card">
          {featured.image && (
            <div className="featured-img-wrap">
              <img
                src={featured.image}
                alt={featured.title}
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <div className="featured-gradient-overlay" />
            </div>
          )}

          <div className="featured-content">
            <div className="featured-meta-row">
              <span className="breaking-badge">
                <Flame size={13} /> FEATURED ADVISORY
              </span>
              <span
                className="category-badge"
                style={{
                  backgroundColor: (CATEGORY_COLORS[featured.category] || CATEGORY_COLORS['Hacking Intel']).bg,
                  borderColor: (CATEGORY_COLORS[featured.category] || CATEGORY_COLORS['Hacking Intel']).border,
                  color: (CATEGORY_COLORS[featured.category] || CATEGORY_COLORS['Hacking Intel']).text,
                }}
              >
                {featured.category === 'Hacking Intel' ? 'Security Intel' : featured.category}
              </span>
              <span className="time-badge">
                <Clock size={13} /> {featured.time_ago || featured.published_at}
              </span>
            </div>

            <h2 className="featured-title">
              <a href={featured.link} target="_blank" rel="noreferrer">
                {featured.title}
              </a>
            </h2>

            <p className="featured-desc">{featured.description}</p>

            <div className="featured-footer">
              <div className="source-info">
                <span className="source-name">{featured.source}</span>
                <span className="verified-check">
                  <CheckCircle2 size={13} />
                </span>
              </div>
              <a
                href={featured.link}
                target="_blank"
                rel="noreferrer"
                className="btn p featured-read-btn"
              >
                <span>Read Full Story</span>
                <ExternalLink size={16} />
              </a>
            </div>
          </div>
        </article>
      )}

      {/* Grid of Other Hacking Articles */}
      {!loading && gridArticles.length > 0 && (
        <div className="news-cards-grid">
          {gridArticles.map((item) => {
            const catStyle = CATEGORY_COLORS[item.category] || CATEGORY_COLORS['Hacking Intel'];
            return (
              <article key={item.id} className="news-card">
                {item.image && (
                  <div className="card-thumb-wrap">
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.parentElement.style.display = 'none';
                      }}
                    />
                    <div className="card-thumb-overlay" />
                  </div>
                )}

                <div className="card-body">
                  <div className="card-meta">
                    <span
                      className="category-pill-tag"
                      style={{
                        backgroundColor: catStyle.bg,
                        borderColor: catStyle.border,
                        color: catStyle.text,
                      }}
                    >
                      {item.category === 'Hacking Intel' ? 'Security Intel' : item.category}
                    </span>
                    <span className="card-time">
                      <Clock size={12} /> {item.time_ago}
                    </span>
                  </div>

                  <h3 className="card-title">
                    <a href={item.link} target="_blank" rel="noreferrer">
                      {item.title}
                    </a>
                  </h3>

                  <p className="card-excerpt">{item.description}</p>

                  <div className="card-footer">
                    <span className="card-source">{item.source}</span>
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noreferrer"
                      className="card-read-link"
                    >
                      <span>Read Story</span>
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
