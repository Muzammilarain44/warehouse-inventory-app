import { useCallback, useEffect, useRef, useState } from 'react';
import {
  api, imageUrl, COMMON_CATEGORIES, formatDate, formatTimestamp,
} from './api.js';

/* ------------------------------- Icons ---------------------------------- */
const Icon = ({ path }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
);
const ICONS = {
  dashboard: 'M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10',
  box: 'M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8',
  plus: 'M12 5v14M5 12h14',
  tag: 'M20 12l-8 8-9-9V4h7l10 8zM7.5 7.5h.01',
  search: 'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM20 20l-3.8-3.8',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
  back: 'M15 5l-7 7 7 7',
  upload: 'M12 16V4m0 0l-4 4m4-4l4 4M4 20h16',
};

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'assets', label: 'All Assets', icon: 'box' },
  { id: 'add', label: 'Add New Asset', icon: 'plus' },
  { id: 'categories', label: 'Categories', icon: 'tag' },
  { id: 'search', label: 'Search Assets', icon: 'search' },
];

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

/* ----------------------------- Small pieces ------------------------------ */
function Thumb({ asset, size = 52 }) {
  const url = imageUrl(asset);
  if (!url) {
    return (
      <div className="thumb thumb-empty" style={{ width: size, height: size }}
        title="No photograph">
        <Icon path={ICONS.box} />
      </div>
    );
  }
  return <img className="thumb" style={{ width: size, height: size }}
    src={url} alt={`Photograph of asset ${asset.asset_id}`} loading="lazy" />;
}

function EmptyState({ title, text, actionLabel, onAction }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon path={ICONS.box} /></div>
      <h3>{title}</h3>
      <p>{text}</p>
      {actionLabel && (
        <button className="btn btn-primary" onClick={onAction}>{actionLabel}</button>
      )}
    </div>
  );
}

function AssetTable({ assets, onView, onEdit, onDelete }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Photograph</th><th>Asset ID</th><th>Category</th>
            <th>Date Added</th><th className="col-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {assets.map((a) => (
            <tr key={a.id}>
              <td><Thumb asset={a} /></td>
              <td className="cell-id">{a.asset_id}</td>
              <td><span className="badge">{a.category}</span></td>
              <td>{formatDate(a.created_at)}</td>
              <td className="col-actions">
                <div className="row-actions">
                  <button className="icon-btn" title="View" aria-label={`View ${a.asset_id}`}
                    onClick={() => onView(a)}><Icon path={ICONS.eye} /></button>
                  <button className="icon-btn" title="Edit" aria-label={`Edit ${a.asset_id}`}
                    onClick={() => onEdit(a)}><Icon path={ICONS.edit} /></button>
                  <button className="icon-btn danger" title="Delete"
                    aria-label={`Delete ${a.asset_id}`}
                    onClick={() => onDelete(a)}><Icon path={ICONS.trash} /></button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------ Asset form ------------------------------- */
function AssetForm({ initial = null, knownCategories = [], onSaved, onCancel, notify }) {
  const isEdit = Boolean(initial);
  const [assetId, setAssetId] = useState(initial?.asset_id || '');
  const preset = initial && COMMON_CATEGORIES.includes(initial.category)
    ? initial.category : (initial ? 'Other' : '');
  const [category, setCategory] = useState(preset);
  const [customCategory, setCustomCategory] = useState(
    initial && !COMMON_CATEGORIES.includes(initial.category) ? initial.category : ''
  );
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(initial ? imageUrl(initial) : null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => () => {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
  }, [preview]);

  const pickFile = (f) => {
    setErrors((e) => ({ ...e, image: undefined }));
    if (!f) return;
    if (!ACCEPTED.includes(f.type)) {
      setErrors((e) => ({ ...e, image: 'Only JPG, JPEG, PNG or WEBP images are allowed.' }));
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setErrors((e) => ({ ...e, image: 'Image is too large. Maximum size is 8 MB.' }));
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const finalCategory = (category === 'Other' ? customCategory : category).trim();
    const next = {};
    if (!assetId.trim()) next.assetId = 'Asset ID is required.';
    if (!category) next.category = 'Please select a category.';
    if (category === 'Other' && !customCategory.trim()) {
      next.category = 'Please type the category name.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    const form = new FormData();
    form.append('asset_id', assetId.trim());
    form.append('category', finalCategory);
    if (file) form.append('image', file);

    setSaving(true);
    try {
      const res = isEdit ? await api.update(initial.id, form) : await api.create(form);
      notify(res.message || 'Saved successfully.', 'success');
      onSaved(res.asset);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const extraCategories = knownCategories.filter((c) => !COMMON_CATEGORIES.includes(c));

  return (
    <form className="card form-card" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="asset-id">Asset ID / Identification Number *</label>
        <input id="asset-id" value={assetId} maxLength={64}
          onChange={(e) => setAssetId(e.target.value)}
          placeholder="e.g. WH-2026-001" autoComplete="off" />
        {errors.assetId && <p className="field-error">{errors.assetId}</p>}
        <p className="field-hint">Must be unique — duplicates are rejected by the server.</p>
      </div>

      <div className="field">
        <label htmlFor="asset-category">Asset Category *</label>
        <select id="asset-category" value={category}
          onChange={(e) => setCategory(e.target.value)}>
          <option value="">Select a category…</option>
          {COMMON_CATEGORIES.filter((c) => c !== 'Other').map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
          {extraCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value="Other">Other (type your own)</option>
        </select>
        {category === 'Other' && (
          <input className="mt" value={customCategory} maxLength={80}
            onChange={(e) => setCustomCategory(e.target.value)}
            placeholder="Type category name" aria-label="Custom category name" />
        )}
        {errors.category && <p className="field-error">{errors.category}</p>}
      </div>

      <div className="field">
        <label>Asset Photograph</label>
        <div className="upload-box" role="button" tabIndex={0}
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files[0]); }}>
          {preview ? (
            <img className="upload-preview" src={preview} alt="Asset preview" />
          ) : (
            <>
              <Icon path={ICONS.upload} />
              <p><strong>Click to upload</strong> or drag &amp; drop</p>
              <p className="field-hint">JPG, JPEG, PNG or WEBP · max 8 MB</p>
            </>
          )}
        </div>
        {preview && (
          <button type="button" className="btn btn-ghost btn-sm"
            onClick={() => fileRef.current?.click()}>Change photograph</button>
        )}
        <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp"
          className="hidden-input" aria-label="Asset photograph"
          onChange={(e) => pickFile(e.target.files[0])} />
        {errors.image && <p className="field-error">{errors.image}</p>}
      </div>

      <div className="field-row">
        <div className="field">
          <label>Date</label>
          <input value={isEdit ? formatDate(initial.created_at) : 'Recorded automatically'}
            disabled />
        </div>
        <div className="field">
          <label>Timestamp</label>
          <input value={isEdit ? formatTimestamp(initial.created_at) : 'Recorded automatically'}
            disabled />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Asset'}
        </button>
      </div>
    </form>
  );
}

/* --------------------------------- App ----------------------------------- */
export default function App() {
  const [page, setPage] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const [latest, setLatest] = useState([]);
  const [assets, setAssets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState(null);
  const [selected, setSelected] = useState(null);   // asset detail view
  const [editing, setEditing] = useState(null);     // asset being edited
  const [deleting, setDeleting] = useState(null);   // asset pending delete confirm

  // All-assets filters
  const [filterQ, setFilterQ] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [sort, setSort] = useState('newest');

  // Search page
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4200);
  }, []);

  const loadDashboard = useCallback(async () => {
    const [s, c] = await Promise.all([api.stats(), api.categories()]);
    setStats(s.stats);
    setLatest(s.latest_assets);
    setCategories(c.categories);
  }, []);

  const loadAssets = useCallback(async () => {
    const res = await api.assets({ q: filterQ, category: filterCategory, sort });
    setAssets(res.assets);
  }, [filterQ, filterCategory, sort]);

  const refresh = useCallback(async () => {
    setLoadError('');
    try {
      await Promise.all([loadDashboard(), loadAssets()]);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [loadDashboard, loadAssets]);

  useEffect(() => { refresh(); }, [refresh]);

  const go = (id) => {
    setPage(id);
    setSelected(null);
    setEditing(null);
    setSidebarOpen(false);
  };

  const viewAsset = async (asset) => {
    try {
      const res = await api.asset(asset.id); // fresh record from the database
      setSelected(res.asset);
      setPage('detail');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const confirmDelete = async () => {
    try {
      const res = await api.remove(deleting.id);
      notify(res.message, 'success');
      setDeleting(null);
      if (selected?.id === deleting.id) go('assets');
      await refresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const runSearch = async (ev) => {
    ev?.preventDefault();
    if (!searchQ.trim()) { setSearchResults(null); return; }
    setSearching(true);
    try {
      const res = await api.search(searchQ.trim());
      setSearchResults(res.assets);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSearching(false);
    }
  };

  const pageTitle = {
    dashboard: 'Dashboard', assets: 'All Assets', add: 'Add New Asset',
    categories: 'Categories', search: 'Search Assets',
    detail: 'Asset Details', edit: 'Edit Asset',
  }[page];

  const tableHandlers = {
    onView: viewAsset,
    onEdit: (a) => { setEditing(a); setPage('edit'); },
    onDelete: setDeleting,
  };

  return (
    <div className="layout">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Icon path={ICONS.box} /></div>
          <div>
            <strong>Warehouse</strong>
            <span>Asset &amp; Inventory</span>
          </div>
          <button className="icon-btn sidebar-close" aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}><Icon path={ICONS.close} /></button>
        </div>
        <nav>
          {NAV.map((item) => (
            <button key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => go(item.id)}>
              <Icon path={ICONS[item.icon]} /> {item.label}
            </button>
          ))}
        </nav>
        <p className="sidebar-foot">React · Flask · SQLite</p>
      </aside>
      {sidebarOpen && <div className="scrim" onClick={() => setSidebarOpen(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" aria-label="Open menu"
            onClick={() => setSidebarOpen(true)}><Icon path={ICONS.menu} /></button>
          <h1>{pageTitle}</h1>
          <button className="btn btn-primary btn-sm topbar-add" onClick={() => go('add')}>
            <Icon path={ICONS.plus} /> Add Asset
          </button>
        </header>

        {toast && <div className={`toast ${toast.type}`} role="status">{toast.message}</div>}
        {loadError && (
          <div className="alert alert-error">
            {loadError}{' '}
            <button className="link-btn" onClick={refresh}>Retry</button>
          </div>
        )}
        {loading ? <p className="muted pad">Loading…</p> : (
          <>
            {page === 'dashboard' && (
              <>
                <section className="stat-grid">
                  <div className="stat-card">
                    <div className="stat-icon blue"><Icon path={ICONS.box} /></div>
                    <div><span>Total Assets</span><strong>{stats?.total_assets ?? 0}</strong></div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-icon violet"><Icon path={ICONS.layers} /></div>
                    <div><span>Total Categories</span><strong>{stats?.total_categories ?? 0}</strong></div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-icon green"><Icon path={ICONS.clock} /></div>
                    <div>
                      <span>Recently Added (7 days)</span>
                      <strong>{stats?.recently_added_assets ?? 0}</strong>
                    </div>
                  </div>
                </section>

                <section className="card">
                  <div className="card-head">
                    <h2>Latest Asset Records</h2>
                    <button className="link-btn" onClick={() => go('assets')}>View all</button>
                  </div>
                  {latest.length === 0 ? (
                    <EmptyState title="No assets yet"
                      text="Add your first warehouse asset to see it here."
                      actionLabel="Add New Asset" onAction={() => go('add')} />
                  ) : (
                    <AssetTable assets={latest} {...tableHandlers} />
                  )}
                </section>
              </>
            )}

            {page === 'assets' && (
              <section className="card">
                <div className="toolbar">
                  <div className="search-box">
                    <Icon path={ICONS.search} />
                    <input value={filterQ} onChange={(e) => setFilterQ(e.target.value)}
                      placeholder="Search by Asset ID…" aria-label="Search by Asset ID" />
                  </div>
                  <select value={filterCategory} aria-label="Filter by category"
                    onChange={(e) => setFilterCategory(e.target.value)}>
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c.name} value={c.name}>{c.name} ({c.count})</option>
                    ))}
                  </select>
                  <select value={sort} aria-label="Sort records"
                    onChange={(e) => setSort(e.target.value)}>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="asset_id">Asset ID A–Z</option>
                  </select>
                </div>
                {assets.length === 0 ? (
                  <EmptyState title="No assets found"
                    text={filterQ || filterCategory
                      ? 'No records match your search or filter. Try clearing them.'
                      : 'There are no asset records yet. Add the first one.'}
                    actionLabel="Add New Asset" onAction={() => go('add')} />
                ) : (
                  <AssetTable assets={assets} {...tableHandlers} />
                )}
              </section>
            )}

            {page === 'add' && (
              <AssetForm knownCategories={categories.map((c) => c.name)} notify={notify}
                onCancel={() => go('assets')}
                onSaved={async (asset) => { await refresh(); viewAsset(asset); }} />
            )}

            {page === 'edit' && editing && (
              <AssetForm initial={editing} knownCategories={categories.map((c) => c.name)}
                notify={notify} onCancel={() => go('assets')}
                onSaved={async (asset) => { await refresh(); viewAsset(asset); }} />
            )}

            {page === 'categories' && (
              categories.length === 0 ? (
                <section className="card">
                  <EmptyState title="No categories yet"
                    text="Categories appear here automatically once assets are added."
                    actionLabel="Add New Asset" onAction={() => go('add')} />
                </section>
              ) : (
                <section className="category-grid">
                  {categories.map((c) => (
                    <button key={c.name} className="category-card"
                      onClick={() => { setFilterCategory(c.name); go('assets'); }}>
                      <div className="stat-icon violet"><Icon path={ICONS.tag} /></div>
                      <strong>{c.name}</strong>
                      <span>{c.count} asset{c.count === 1 ? '' : 's'}</span>
                    </button>
                  ))}
                </section>
              )
            )}

            {page === 'search' && (
              <section className="card">
                <form className="toolbar" onSubmit={runSearch}>
                  <div className="search-box grow">
                    <Icon path={ICONS.search} />
                    <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)}
                      placeholder="Enter Asset ID or category…" aria-label="Search assets" />
                  </div>
                  <button className="btn btn-primary" type="submit" disabled={searching}>
                    {searching ? 'Searching…' : 'Search'}
                  </button>
                </form>
                {searchResults === null ? (
                  <p className="muted pad">Search returns real records from the database.</p>
                ) : searchResults.length === 0 ? (
                  <EmptyState title="No matching assets"
                    text={`Nothing found for “${searchQ}”. Check the Asset ID and try again.`} />
                ) : (
                  <AssetTable assets={searchResults} {...tableHandlers} />
                )}
              </section>
            )}

            {page === 'detail' && selected && (
              <section className="card detail-card">
                <button className="link-btn back-btn" onClick={() => go('assets')}>
                  <Icon path={ICONS.back} /> Back to All Assets
                </button>
                <div className="detail-grid">
                  <div className="detail-photo">
                    {imageUrl(selected) ? (
                      <img src={imageUrl(selected)}
                        alt={`Photograph of asset ${selected.asset_id}`} />
                    ) : (
                      <div className="detail-photo-empty">
                        <Icon path={ICONS.box} /><span>No photograph uploaded</span>
                      </div>
                    )}
                  </div>
                  <dl className="detail-list">
                    <div><dt>Asset ID</dt><dd className="cell-id">{selected.asset_id}</dd></div>
                    <div><dt>Category</dt><dd><span className="badge">{selected.category}</span></dd></div>
                    <div><dt>Date Added</dt><dd>{formatDate(selected.created_at)}</dd></div>
                    <div><dt>Exact Timestamp</dt><dd>{formatTimestamp(selected.created_at)}</dd></div>
                    <div><dt>Last Updated</dt><dd>{formatTimestamp(selected.updated_at)}</dd></div>
                  </dl>
                </div>
                <div className="form-actions">
                  <button className="btn btn-danger-ghost" onClick={() => setDeleting(selected)}>
                    Delete
                  </button>
                  <button className="btn btn-primary"
                    onClick={() => { setEditing(selected); setPage('edit'); }}>
                    Edit Asset
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {deleting && (
        <div className="modal-scrim" role="dialog" aria-modal="true"
          aria-label="Confirm delete">
          <div className="modal">
            <h2>Delete this asset?</h2>
            <p>
              Asset <strong>{deleting.asset_id}</strong> ({deleting.category}) and its
              photograph will be permanently removed. This cannot be undone.
            </p>
            <div className="form-actions">
              <button className="btn btn-ghost" onClick={() => setDeleting(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
