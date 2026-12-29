import { useEffect } from 'react';

const SITE_URL = 'https://balitbangdaprov.vercel.app';
const DEFAULT_TITLE = 'Database Policy Paper — Balitbangda Provinsi Lampung';
const DEFAULT_DESC =
    'Repositori resmi Policy Paper dan kajian kebijakan strategis Badan Penelitian dan Pengembangan Daerah (Balitbangda) Provinsi Lampung.';
const DEFAULT_IMAGE = `${SITE_URL}/logo_pemprov.png`;

function setMeta(attr, key, content) {
    if (content === undefined || content === null) return;
    let el = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
    }
    el.setAttribute('content', String(content));
}

function setCanonical(href) {
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
    }
    link.setAttribute('href', href);
}

function setJsonLd(data) {
    const existing = document.getElementById('page-json-ld');
    if (!data) {
        if (existing) existing.remove();
        return;
    }
    const script = existing || document.createElement('script');
    script.id = 'page-json-ld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data);
    if (!existing) document.head.appendChild(script);
}

function setCitationMetas(citation) {
    document.head.querySelectorAll('meta[data-dynamic-citation="1"]').forEach((el) => el.remove());
    if (!citation) return;

    const add = (name, content) => {
        if (!content) return;
        const m = document.createElement('meta');
        m.setAttribute('name', name);
        m.setAttribute('content', String(content));
        m.setAttribute('data-dynamic-citation', '1');
        document.head.appendChild(m);
    };

    add('citation_title', citation.title);
    add('citation_publication_date', citation.year);
    add('citation_publisher', 'Balitbangda Provinsi Lampung');
    add('citation_pdf_url', citation.pdfUrl);
    (citation.authors || []).forEach((author) => add('citation_author', author));
}

/**
 * Lightweight zero-dependency SEO hook for React SPA routes.
 * Updates title, meta description, robots, canonical, Open Graph, citation_* tags, and JSON-LD.
 */
export function usePageSeo({
    title,
    description,
    canonicalPath,
    image,
    type = 'website',
    noIndex = false,
    jsonLd = null,
    citation = null,
} = {}) {
    const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : '';
    const citationKey = citation ? JSON.stringify(citation) : '';

    useEffect(() => {
        const resolvedTitle = title || DEFAULT_TITLE;
        const resolvedDesc = description || DEFAULT_DESC;
        const resolvedUrl = canonicalPath ? `${SITE_URL}${canonicalPath}` : `${SITE_URL}/katalog`;
        const resolvedImage = image || DEFAULT_IMAGE;

        document.title = resolvedTitle;
        setMeta('name', 'description', resolvedDesc);
        setMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
        setCanonical(resolvedUrl);

        setMeta('property', 'og:type', type);
        setMeta('property', 'og:title', resolvedTitle);
        setMeta('property', 'og:description', resolvedDesc);
        setMeta('property', 'og:url', resolvedUrl);
        setMeta('property', 'og:image', resolvedImage);

        setMeta('name', 'twitter:title', resolvedTitle);
        setMeta('name', 'twitter:description', resolvedDesc);
        setMeta('name', 'twitter:image', resolvedImage);

        setJsonLd(jsonLdKey ? JSON.parse(jsonLdKey) : null);
        setCitationMetas(citationKey ? JSON.parse(citationKey) : null);
    }, [title, description, canonicalPath, image, type, noIndex, jsonLdKey, citationKey]);
}
