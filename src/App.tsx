import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { tracks, genreNames, products, licenses, socialProfiles, currency } from './catalog'
import type { CartItem } from './catalog'
import { Player, DraftPrice } from './Player'
import type { PlayerState } from './Player'
import { maxQuantity, storageKey, readCart, mergeCart, makeBeatItem, makeMerchItem, cartSubtotal } from './commerce'
import { LicenseComparison, BookingForm, DemoCheckout, DemoReceipt } from './CommercePanels'
import type { Receipt } from './CommercePanels'
import { Equalizer } from './Equalizer'

const campaign = `${import.meta.env.BASE_URL}raww-streetwear-campaign.png`
const wizard = `${import.meta.env.BASE_URL}brand/beat-wizard.png`
const storm = `${import.meta.env.BASE_URL}brand/storm.webp`
const studioCollection = `${import.meta.env.BASE_URL}brand/collection.webp`
const features = [
  { title: 'Merch', text: 'Rep the movement. Exclusive drops. Premium quality.', action: 'Shop merch', image: 'merch' },
  { title: 'Collaborate', text: 'Let’s create something bigger together. Artists. Producers. Visionaries.', action: 'Connect', image: 'collaborate' },
  { title: 'For hire', text: 'Need custom beats, mixing, or production? Let’s bring your vision to life.', action: 'Book now', image: 'hire' },
] as const
const nav = ['Home', 'Beats', 'Merch', 'Collaborate', 'Featured Artists', 'Contact'] as const
const socials = Object.keys(socialProfiles)
const waveform = [12, 20, 34, 18, 46, 62, 30, 78, 44, 23, 58, 90, 48, 72, 30, 52, 18, 65, 32, 85, 48, 22, 62, 35, 48, 18, 30, 10]

function Wave({ index = 0 }: { index?: number }) {
  return <span className="wave-bars" aria-hidden="true">{waveform.map((_, i) =>
    <span key={i} style={{ height: `${waveform[(i + index * 3) % waveform.length]}%` }} />
  )}</span>
}

const emptyPlayer: PlayerState = { index: null, playing: false, current: 0, duration: 0, volume: 0.8, error: '' }
function ProductImage({ crop, alt }: { crop: string; alt: string }) {
  return <div className={`product-shot ${crop}`}><img src={crop === 'wizard' ? wizard : campaign} alt={alt} loading="lazy" /></div>
}

function InquiryForm({ kind }: { kind: string }) {
  const [preview, setPreview] = useState<{name: string; email: string; topic: string; details: string} | null>(null)
  const [review, setReview] = useState(false)
  const topics = kind === 'For hire' ? ['Custom beat', 'Mixing', 'Mastering', 'Production', 'Other'] :
    kind === 'Collaborate' ? ['Artist collaboration', 'Producer collaboration', 'Featured artist submission', 'Other'] :
    ['Beat licensing', 'Merchandise', 'General inquiry', 'Other']
  return preview && review ? <div className="rc-card">
    <p className="rc-notice" role="status">Request preview prepared. Nothing has been sent or stored on a server.</p>
    <dl className="request-summary"><dt>Name</dt><dd>{preview.name}</dd><dt>Email</dt><dd>{preview.email}</dd><dt>Subject</dt><dd>{preview.topic}</dd><dt>Details</dt><dd className="whitespace-pre-wrap">{preview.details}</dd></dl>
    <button className="rc-button" onClick={() => setReview(false)}>Edit request</button>
  </div> : <form className="rc-form" onSubmit={(e: FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      const f = new FormData(e.currentTarget)
      setPreview({name: String(f.get('name')), email: String(f.get('email')), topic: String(f.get('topic')), details: String(f.get('details')) }); setReview(true)
    }}>
      <p className="rc-muted">Prepare your request. Message delivery will be connected after the contact service is configured.</p>
      <label>Name<input name="name" defaultValue={preview?.name} autoComplete="name" required maxLength={120}/></label>
      <label>Email<input name="email" defaultValue={preview?.email} type="email" autoComplete="email" required maxLength={254}/></label>
      <label>Request type<select name="topic" aria-label="Request type" defaultValue={preview?.topic}>{topics.map(t => <option key={t}>{t}</option>)}</select></label>
      <label>Project details<textarea name="details" defaultValue={preview?.details} rows={5} required maxLength={3000}/></label>
      <button className="rc-button primary" type="submit">Review request</button>
    </form>
}

export default function App() {
  const [panel, setPanel] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState('All genres')
  const [bpmRange, setBpmRange] = useState('Any BPM')
  const [sort, setSort] = useState('Featured')
  const [catalogPage, setCatalogPage] = useState(1)
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState('')
  const [trackIndex, setTrackIndex] = useState(0)
  const [productIndex, setProductIndex] = useState(0)
  const [licenseIndex, setLicenseIndex] = useState(0)
  const [size, setSize] = useState('')
  const [color, setColor] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [cart, setCart] = useState<CartItem[]>(readCart)
  const [cartMessage, setCartMessage] = useState('')
  const [receipt, setReceipt] = useState<Receipt|null>(null)
  const [exclusiveTrack, setExclusiveTrack] = useState('')
  const [player, setPlayer] = useState<PlayerState>(emptyPlayer)
  const [localAudio, setLocalAudio] = useState<Record<number, {url: string; name: string}>>({})
  const localUrls = useRef<Record<number, string>>({})
  const dialog = useRef<HTMLDialogElement>(null)
  const audio = useRef<HTMLAudioElement>(null)
  const audioIndex = useRef<number | null>(null)
  const audioSource = useRef('')
  const requestID = useRef(0)
  const lastFocused = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const d = dialog.current
    if (panel && d && !d.open) {
      lastFocused.current = document.activeElement as HTMLElement
      d.showModal()
    }
    if (panel && d?.open) {
      d.scrollTop = 0
      d.querySelector<HTMLElement>('#panel-title')?.focus({ preventScroll: true })
    }
    if (!panel && d?.open) {
      d.close()
      lastFocused.current?.focus()
    }
  }, [panel])
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(cart)) } catch { /* in-memory cart remains available */ } }, [cart])
  useEffect(() => {
    const a = audio.current
    return () => { a?.pause(); Object.values(localUrls.current).forEach(URL.revokeObjectURL); localUrls.current = {} }
  }, [])

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0)
  const cartTotal = cartSubtotal(cart)
  const active = tracks[trackIndex]
  const product = products[productIndex]
  const selectedLicense = licenses[licenseIndex]
  function source(index: number) {
    const preview = tracks[index].preview
    return localAudio[index]?.url || (preview.startsWith('data:') ? preview : preview ? `${import.meta.env.BASE_URL}${preview}` : '')
  }

  function show(name: string) {
    setQuery('')
    setGenre('All genres')
    setBpmRange('Any BPM')
    setSort('Featured')
    setCatalogPage(1)
    setCartMessage('')
    setExclusiveTrack('')
    if (name !== 'Demo receipt') setReceipt(null)
    setPanel(name)
  }
  function openGenre(name: string) { show('Beats'); setGenre(name) }
  function navigate(name: string) {
    if (name === 'Home') { setPanel(null); window.scrollTo({ top: 0 }); return }
    show(name)
  }
  function openTrack(index: number) {
    setTrackIndex(index)
    const existing = cart.find(i => i.key.startsWith('beat:' + tracks[index].id + ':'))
    const chosen = licenses.findIndex(l => existing?.key === 'beat:' + tracks[index].id + ':' + l.id)
    setLicenseIndex(Math.max(0, chosen))
    setCartMessage('')
    setPanel('Beat details')
  }
  function openProduct(index: number) {
    setProductIndex(index)
    setSize(products[index].sizes.length === 1 ? products[index].sizes[0] : '')
    setColor(products[index].colors[0])
    setQuantity(1)
    setCartMessage('')
    setPanel('Product details')
  }

  async function play(index: number) {
    const a = audio.current
    if (!a || !source(index)) { openTrack(index); return }
    const src = source(index)
    const token = ++requestID.current
    if (audioIndex.current === index && audioSource.current === src && !a.paused) {
      a.pause()
      return
    }
    if (audioIndex.current !== index || audioSource.current !== src) {
      a.pause()
      audioIndex.current = index
      audioSource.current = src
      a.src = src
      a.load()
      setPlayer(previous => ({ ...previous, index, playing: false, current: 0, duration: 0, error: '' }))
    }
    try {
      if (a.ended) a.currentTime = 0
      a.volume = player.volume
      await a.play()
    } catch {
      if (token === requestID.current) setPlayer(previous => ({ ...previous, playing: false, error: 'Preview could not play. Check the audio file or format.' }))
    }
  }
  function stopPlayer() {
    ++requestID.current
    const a = audio.current
    a?.pause()
    audioIndex.current = null
    audioSource.current = ''
    if (a) { a.removeAttribute('src'); a.load() }
    setPlayer(previous => ({ ...emptyPlayer, volume: previous.volume }))
  }
  function attachAudio(index: number, file?: File) {
    if (!file) return
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i.test(file.name)) {
      setCartMessage('Choose a supported audio file.')
      return
    }
    if (audioIndex.current === index) stopPlayer()
    if (localUrls.current[index]) URL.revokeObjectURL(localUrls.current[index])
    const url = URL.createObjectURL(file)
    localUrls.current[index] = url
    setLocalAudio(previous => ({ ...previous, [index]: { url, name: file.name } }))
    setCartMessage(`${tracks[index].genre}: ${file.name} attached for this session.`)
  }
  function removeAudio(index: number) {
    if (audioIndex.current === index) stopPlayer()
    if (localUrls.current[index]) URL.revokeObjectURL(localUrls.current[index])
    delete localUrls.current[index]
    setLocalAudio(previous => { const next = { ...previous }; delete next[index]; return next })
    setCartMessage('Catalog preview restored.')
  }
  function updateFromAudio() {
    const a = audio.current
    if (!a || audioIndex.current === null) return
    setPlayer(previous => ({ ...previous, index: audioIndex.current, playing: !a.paused && !a.ended, current: a.currentTime || 0, duration: Number.isFinite(a.duration) ? a.duration : 0 }))
  }
  function renderPlayer(close = false) {
    if (player.index === null) return null
    const index = player.index
    const currentGenre = tracks[index].genre
    const inGenre = tracks.map((track, i) => ({ track, i })).filter(({ track }) => track.genre === currentGenre)
    const position = inGenre.findIndex(({ i }) => i === index)
    return <Player title={tracks[index].title} bpm={tracks[index].bpm} genre={currentGenre} position={position + 1} total={inGenre.length}
      state={player} onToggle={() => void play(index)}
      onPrevious={position > 0 ? () => void play(inGenre[position - 1].i) : undefined}
      onNext={position >= 0 && position < inGenre.length - 1 ? () => void play(inGenre[position + 1].i) : undefined}
      onSeek={value => { if (audio.current && Number.isFinite(audio.current.duration)) audio.current.currentTime = value }}
      onVolume={value => { if (audio.current) audio.current.volume = value; setPlayer(previous => ({ ...previous, volume: value })) }}
      onLicense={() => openTrack(index)} onClose={close ? stopPlayer : undefined} />
  }

  function addItem(item: CartItem | null) {
    if (!item) { setCartMessage('Choose valid product options first.'); return }
    const existing = item.category === 'Beat' && cart.some(i => i.key.startsWith(item.key.split(':').slice(0,2).join(':') + ':'))
    setCart(previous => mergeCart(previous,item))
    setCartMessage(existing ? `${item.name}: selected license updated in your cart.` : `${item.name} added to cart.`)
  }
  function requestExclusive() {
    setExclusiveTrack(active.title)
    setCartMessage('')
    setPanel('Exclusive inquiry')
  }
  function completeDemo(result: Receipt) {
    setReceipt(result)
    setCart([])
    setCartMessage('')
    setPanel('Demo receipt')
  }
  function setItemQuantity(key: string, value: number) {
    setCart(previous => previous.map(item => item.key === key ? { ...item, quantity: Math.max(1, Math.min(maxQuantity, value)) } : item))
  }
  function removeItem(key: string) { setCart(previous => previous.filter(i => i.key !== key)) }
  function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubscribed(email)
    show('Stay connected')
  }
  function newsletter() {
    return <form onSubmit={subscribe} aria-label="Email updates" className="newsletter-form">
      <label className="sr-only" htmlFor="newsletter-email">Email address</label>
      <input id="newsletter-email" type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Enter your email" />
      <button type="submit" className="home-button primary">Subscribe</button>
    </form>
  }
  function social(name: string) {
    const url = socialProfiles[name]
    if (url && /^https:\/\//i.test(url)) window.open(url, '_blank', 'noopener,noreferrer')
    else show(name)
  }
  const matching = tracks.map((track, index) => ({track, index})).filter(({track}) => {
    const matchesQuery = `${track.title} ${track.genre} ${track.bpm} ${track.tag} ${track.key}`.toLowerCase().includes(query.trim().toLowerCase())
    const matchesGenre = genre === 'All genres' || track.genre === genre
    const matchesBpm = bpmRange === 'Any BPM' || (bpmRange === 'Under 90' && track.bpm < 90) || (bpmRange === '90–119' && track.bpm >= 90 && track.bpm < 120) || (bpmRange === '120 and above' && track.bpm >= 120)
    return matchesQuery && matchesGenre && matchesBpm
  }).sort((a,b) => sort === 'BPM · low to high' ? a.track.bpm - b.track.bpm : sort === 'BPM · high to low' ? b.track.bpm - a.track.bpm : sort === 'Title A–Z' ? a.track.title.localeCompare(b.track.title) : a.index - b.index)
  // Keep an expanding inventory navigable on phones and desktops.
  const pageSize = 16
  const totalPages = Math.max(1, Math.ceil(matching.length / pageSize))
  const currentPage = Math.min(catalogPage, totalPages)
  const displayed = matching.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  function goToCatalogPage(next: number) {
    setCatalogPage(Math.min(totalPages, Math.max(1, next)))
    dialog.current?.scrollTo({ top: 0 })
  }
  function catalogPager() {
    if (totalPages <= 1) return null
    return <nav className="catalog-pager" aria-label="Beat catalog pages">
      <button className="rc-button" disabled={currentPage <= 1} onClick={() => goToCatalogPage(currentPage - 1)}>Previous</button>
      <span>Page {currentPage} of {totalPages}</span>
      <button className="rc-button" disabled={currentPage >= totalPages} onClick={() => goToCatalogPage(currentPage + 1)}>Next</button>
    </nav>
  }
  const matchingProducts = products.map((item,index) => ({item,index})).filter(({item}) => `${item.title} ${item.description}`.toLowerCase().includes(query.trim().toLowerCase()))
  const inquiry = panel === 'Collaborate' || panel === 'Contact'

  return <div className={`site-shell ${player.index !== null ? 'has-player' : ''}`}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="site-header">
      <div className="header-inner site-container">
        <button type="button" className="brand" aria-label="RawwConnectionBeatz home" onClick={() => navigate('Home')}>
          <span>RAWWCONNECTION</span><span className="brand-blue">BEATZ</span>
        </button>
        <nav className="desktop-nav" aria-label="Main navigation">
          {nav.map(name => <button className={`nav-link ${name === 'Home' ? 'is-home' : ''}`} key={name} onClick={() => navigate(name)}>{name}</button>)}
        </nav>
        <div className="header-actions">
          <button className="header-button" aria-label="Search" onClick={() => show('Search')}><span className="search-symbol" aria-hidden="true"/><span className="header-label">Search</span></button>
          <button className="header-button" aria-label={`Cart, ${cartCount} items`} onClick={() => show('Cart')}><span className="cart-symbol" aria-hidden="true"/><span className="header-label">Cart</span><span className="cart-count">{cartCount}</span></button>
          <button className="header-button" aria-label="Menu" onClick={() => show('Menu')}><span className="menu-symbol" aria-hidden="true"/><span className="header-label">Menu</span></button>
        </div>
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>
      <audio ref={audio} preload="none" onPlay={updateFromAudio} onPause={updateFromAudio} onTimeUpdate={updateFromAudio} onLoadedMetadata={updateFromAudio} onDurationChange={updateFromAudio} onEnded={updateFromAudio}
        onError={() => { if (audioIndex.current !== null) setPlayer(previous => ({ ...previous, playing: false, error: 'This preview could not be loaded.' })) }} />
      <section className="brand-hero" aria-label="RawwConnectionBeatz" style={{ backgroundImage: `linear-gradient(180deg,rgba(1,5,10,.04),rgba(1,5,10,.24) 55%,#03070c 100%), url("${storm}")` }}>
        <div className="site-container hero-inner">
          <h1><span>RAWWCONNECTION</span><span>BEATZ</span></h1>
          <p>Where raw energy becomes sound</p>
          <div className="hero-actions">
            <button className="home-button primary" onClick={() => show('Beats')}><span aria-hidden="true" className="small-play"/> Explore beats</button>
            <button className="home-button" onClick={() => show('For hire')}>Book a custom beat</button>
          </div>
        </div>
      </section>
      <section className="site-container beats-section" aria-labelledby="beats-heading">
        <div className="section-heading"><h2 id="beats-heading">Explore our sound</h2><p>Play. Feel. Connect. · {tracks.length} beats</p></div>
        <div className="beats-grid">
          {genreNames.map((name) => {
            const available = tracks.map((track,i) => ({track,i})).filter(({track}) => track.genre === name)
            const featured = available[0]
            const playing = !!featured && player.index === featured.i && player.playing
            return <article key={name} className={`beat-card ${playing ? 'playing' : ''} ${!featured ? 'empty-genre' : ''}`}>
              <span className="genre-label">{name}</span>
              {featured ? <>
                <button type="button" className="beat-visual genre-play" aria-pressed={playing}
                  aria-label={`${playing ? 'Pause' : 'Play preview for'} ${featured.track.title}, ${name}`} onClick={() => void play(featured.i)}>
                  <Wave index={featured.i}/><span className="beat-disc" aria-hidden="true"><span className={playing ? 'disc-pause' : 'disc-play'}/></span>
                </button>
                <span className="beat-name">{featured.track.title}</span><span className="beat-bpm">~{featured.track.bpm} BPM</span>
                <button className="genre-browse" aria-label={`Browse ${name} beats`} onClick={() => openGenre(name)}>Browse {available.length} {available.length === 1 ? 'beat' : 'beats'}</button>
              </> : <>
                <div className="beat-visual" aria-hidden="true"><Wave/><span className="beat-disc"><span>—</span></span></div>
                <span className="beat-name">Coming soon</span><span className="beat-bpm">No previews yet</span>
                <button className="genre-browse" aria-label={`Browse ${name} beats`} onClick={() => openGenre(name)}>View genre</button>
              </>}
            </article>
          })}
        </div>
      </section>
      <Equalizer audio={audio} track={player.index === null ? null : tracks[player.index].id} playing={player.playing} catalogPreview={player.index !== null && !localAudio[player.index]}/>
      <section className="site-container feature-grid" aria-label="Merchandise and services">
        {features.map(({title,text,action,image}) => <article className="feature-card" key={title}>
          <div aria-hidden="true" className={`feature-image ${image}`} style={{backgroundImage:`url("${image === 'merch' ? campaign : studioCollection}")`}}/>
          <div className="feature-copy"><h2>{title}</h2><p>{text}</p><button className="home-button feature-button" onClick={()=>show(title)}>{action}</button></div>
        </article>)}
      </section>
    </main>
    <footer className="site-footer">
      <div className="site-container footer-inner">
        <div className="footer-copy"><h2>Stay connected</h2><p>Subscribe for updates, new beats &amp; exclusive offers.</p></div>
        {newsletter()}
        <nav className="social-links" aria-label="Social media">{socials.map(name => <button key={name} onClick={()=>social(name)}>{name}</button>)}</nav>
      </div>
    </footer>
    {!panel && player.index !== null && <aside className="floating-player">{renderPlayer(true)}</aside>}
    <dialog ref={dialog} onClose={() => setPanel(null)} aria-labelledby="panel-title" className="rc-dialog">
      <header className="dialog-top">
        <h2 id="panel-title" tabIndex={-1}>{panel}</h2>
        <div className="dialog-actions">
          {panel !== 'Cart' && panel !== 'Checkout' && panel !== 'Demo receipt' && <button className="rc-button" onClick={() => show('Cart')}>Cart ({cartCount})</button>}
          <button className="rc-button" type="button" onClick={() => setPanel(null)}>Close</button>
        </div>
      </header>
      <div className="dialog-content">
        {panel === 'Menu' && <nav aria-label="Expanded navigation" className="menu-grid">
          {[...nav, 'Search', 'Cart', 'Audio setup'].map(name =>
            <button key={name} className="rc-button" onClick={() => navigate(name)}>{name}</button>)}
        </nav>}
        {(panel === 'Beats' || panel === 'Search') && <>
          <div className="filters">
            <label>Search<input type="search" placeholder="Title, genre, BPM or key" value={query} onChange={e => {setQuery(e.target.value); setCatalogPage(1)}}/></label>
            <label>Genre<select aria-label="Genre" value={genre} onChange={e => {setGenre(e.target.value); setCatalogPage(1)}}>{['All genres', ...genreNames].map(g => <option key={g}>{g}</option>)}</select></label>
            <label>BPM<select aria-label="BPM" value={bpmRange} onChange={e => {setBpmRange(e.target.value); setCatalogPage(1)}}>{['Any BPM','Under 90','90–119','120 and above'].map(b => <option key={b}>{b}</option>)}</select></label>
            <label>Sort<select aria-label="Sort" value={sort} onChange={e => {setSort(e.target.value); setCatalogPage(1)}}>{['Featured','BPM · low to high','BPM · high to low','Title A–Z'].map(s => <option key={s}>{s}</option>)}</select></label>
          </div>
          <p className="rc-muted" role="status">{matching.length} {matching.length === 1 ? 'beat' : 'beats'} · Genre, tempo and key are provisional estimates.</p>
          {catalogPager()}
          <div className="track-list">
            {displayed.map(({track,index}) => <article key={track.id} className="track-row">
              <div className="track-orb" aria-hidden="true">♫</div>
              <div className="track-meta"><strong>{track.title}</strong><small>{track.genre} · {track.bpm > 0 ? `~${track.bpm} BPM` : "BPM unconfirmed"} · {track.key === "Uncertain" ? "Key unconfirmed" : track.key + " (est.)"}</small><small>{track.tag} · {localAudio[index] ? "Local preview" : track.previewSeconds + "s preview"}</small></div>
              <div className="track-actions">{source(index) && <button className="rc-button" onClick={() => void play(index)} aria-label={`${player.index===index&&player.playing?'Pause':'Play'} ${track.title}`}>{player.index===index&&player.playing?'Pause':'Play'}</button>}
                <button className="rc-button primary track-license" onClick={() => openTrack(index)} aria-label={`View licenses for ${track.title}`}>License <small>from {currency(licenses[0].price)} draft</small></button></div>
            </article>)}
          </div>
          {catalogPager()}
          {matching.length === 0 && <p className="rc-notice">{genre !== "All genres" && !tracks.some(t => t.genre === genre) ? "No beats have been added to this genre yet." : "No beats match your filters."}</p>}
          {panel === 'Search' && query.trim() && <><h3>Merchandise</h3>{matchingProducts.length ? matchingProducts.map(({item,index}) => <article key={item.id} className="track-row"><span>{item.title}</span><button className="rc-button" onClick={()=>openProduct(index)}>View product</button></article>) : <p className="rc-muted">No merchandise matches.</p>}</>}
        </>}
        {panel === 'Beat details' && <>
          <button className="rc-button" onClick={()=>show('Beats')}>← All beats</button>
          <div className="beat-detail"><div className="track-orb large" aria-hidden="true">♫</div><div><h3>{active.title}</h3><p className="rc-muted">{active.genre} · {active.tag}<br/>{active.bpm > 0 ? `~${active.bpm} BPM` : "BPM unconfirmed"} · {active.key === "Uncertain" ? "Key unconfirmed" : active.key + " (est.)"}<br/>{localAudio[trackIndex] ? "Local preview" : active.previewSeconds + "s preview"} · alternate pulse: {active.alternateBpm} BPM</p>
            {source(trackIndex) ? <button className="rc-button primary" onClick={()=>void play(trackIndex)}>{player.index===trackIndex&&player.playing?'Pause preview':'Play preview'}</button> : <p className="rc-notice">Audio preview is not loaded yet.</p>}
          </div></div>
          <h3>Choose a license</h3>
          <p className="rc-muted">Select a draft package. Full-length files, stems, rights, distribution limits and contract terms are not yet confirmed. The 26-second preview is the only file available on this demo site.</p>
          <div className="option-list">{licenses.map((license,i) => <label className={`license-card ${licenseIndex===i?'selected':''}`} key={license.id}>
            <input type="radio" name="license" checked={licenseIndex===i} onChange={()=>setLicenseIndex(i)}/><span><strong>{license.name}</strong><small>{license.files} · {license.description}</small></span><DraftPrice value={license.price}/>
          </label>)}</div>
          <div className="action-row"><button className="rc-button primary" onClick={()=>addItem(makeBeatItem(active.id,selectedLicense.id))}>Add to cart</button>
            <button className="rc-button" onClick={()=>show('Cart')}>View cart</button></div>
          <details className="rc-card license-expand"><summary>Compare license packages</summary><LicenseComparison/></details>
          <div className="rc-card exclusive-callout"><div><h3>Exclusive licensing</h3><p className="rc-muted">Request an individual quote and confirm rights with the producer.</p></div><button className="rc-button" onClick={requestExclusive}>Request exclusive quote</button></div>
        </>}
        {panel === 'Merch' && <>
          <img className="campaign" src={campaign} alt="Three models wearing RawwConnectionBeatz hoodies, shirts and signature caps in a recording studio"/>
          <h3>Raw Energy Collection</h3>
          <p className="rc-muted">Concept merchandise · Draft designs, colorways and pricing. The Beat Wizard hoodie joins the collection.</p>
          <section className="product-grid" aria-label="Merchandise products">
            {products.map((item,index) => <article key={item.id} className="product-card"><ProductImage crop={item.crop} alt={`${item.title} campaign concept`}/><div className="product-copy"><h3>{item.title}</h3><DraftPrice value={item.price}/><p className="rc-muted">{item.sizes.length===1?item.sizes[0]:'S–3XL'} · {item.colors.length} {item.colors.length===1?'color':'colors'}</p><button className="rc-button primary" onClick={()=>openProduct(index)}>View product</button></div></article>)}
          </section>
        </>}
        {panel === 'Product details' && <>
          <button className="rc-button" onClick={()=>show('Merch')}>← All merchandise</button>
          <div className="product-detail">
            <ProductImage crop={product.crop} alt={`${product.title} on a model — concept artwork`}/>
            <form className="rc-form" onSubmit={e=>{e.preventDefault(); if(!size || !color)return; addItem(makeMerchItem(product.id,size,color,quantity))}}>
              <h3>{product.title}</h3><DraftPrice value={product.price}/>
              <p className="rc-muted">{product.description}</p>
              <label>Color<select aria-label="Color" required value={color} onChange={e=>setColor(e.target.value)}>{product.colors.map(c=><option key={c}>{c}</option>)}</select></label>
              <label>Size<select aria-label="Size" required value={size} onChange={e=>setSize(e.target.value)}><option value="" disabled>Select a size</option>{product.sizes.map(s=><option key={s}>{s}</option>)}</select></label>
              <label>Quantity<select aria-label="Quantity" value={quantity} onChange={e=>setQuantity(Number(e.target.value))}>{Array.from({length:maxQuantity},(_,i)=>i+1).map(v=><option key={v}>{v}</option>)}</select></label>
              <div className="cart-total"><strong>Draft item subtotal</strong><strong>{currency(product.price*quantity)}</strong></div>
              <button className="rc-button primary" type="submit">Add to cart</button>
              <button className="rc-button" type="button" onClick={()=>show('Cart')}>View cart</button>
            </form>
          </div>
        </>}
        {panel === 'Cart' && <>
          <p className="rc-notice">Test store. All prices are draft; final license rights, shipping, tax, payments and fulfillment are not connected.</p>
          {cart.length ? <>
            {(['Beat','Merch'] as const).map(category=>{
              const items=cart.filter(i=>i.category===category)
              return items.length>0&&<section className="cart-section" key={category}><h3>{category==='Beat'?'Digital beat licenses':'Physical merchandise'}</h3>
                <div className="track-list">{items.map(item=><article className="cart-row" key={item.key}>
                  <div><strong>{item.name}</strong><small>{item.variant}</small><DraftPrice value={item.price}/></div>
                  {item.category==='Merch'&&<label className="cart-quantity">Qty<select aria-label={`Quantity for ${item.name}, ${item.variant}`} value={item.quantity} onChange={e=>setItemQuantity(item.key,Number(e.target.value))}>{Array.from({length:maxQuantity},(_,i)=>i+1).map(v=><option key={v}>{v}</option>)}</select></label>}
                  {item.category==='Beat'&&<button className="rc-button" onClick={()=>openTrack(tracks.findIndex(t=>item.key.startsWith('beat:'+t.id+':')))}>Change license</button>}
                  <strong>{currency(item.price*item.quantity)}</strong>
                  <button className="rc-button" aria-label={`Remove ${item.name}, ${item.variant}`} onClick={()=>removeItem(item.key)}>Remove</button>
                </article>)}</div><div className="summary-row"><span>{category==='Beat'?'Digital subtotal':'Merch subtotal'}</span><strong>{currency(cartSubtotal(items))}</strong></div>
              </section>
            })}
            <div className="cart-total"><strong>Draft subtotal</strong><strong>{currency(cartTotal)}</strong></div>
            <p className="rc-muted">Shipping and tax will require actual fulfillment settings. No final amount due is shown.</p>
            <div className="action-row"><button className="rc-button primary" onClick={()=>show('Checkout')}>Review checkout</button><button className="rc-button" onClick={()=>show('Beats')}>Shop beats</button><button className="rc-button" onClick={()=>show('Merch')}>Shop merch</button></div>
          </> : <div className="rc-card"><h3>Your cart is empty</h3><div className="action-row"><button className="rc-button primary" onClick={()=>show('Beats')}>Browse beats</button><button className="rc-button" onClick={()=>show('Merch')}>Browse merch</button></div></div>}
        </>}
        {panel === 'Checkout' && (cart.length>0?<><p className="rc-notice">Demo checkout · No real payment or fulfillment</p><DemoCheckout cart={cart} onBack={()=>show('Cart')} onComplete={completeDemo}/></>: <div className="rc-card"><h3>Your cart is empty</h3><button className="rc-button" onClick={()=>show('Cart')}>Back to cart</button></div>)}
        {panel === 'Demo receipt' && receipt && <DemoReceipt receipt={receipt} onContinue={()=>show('Beats')} onRestore={()=>{setCart(receipt.items);show('Cart')}}/>}
        {panel === 'For hire' && <BookingForm key="hire" onDone={()=>setPanel(null)}/>}
        {panel === 'Exclusive inquiry' && <BookingForm key={exclusiveTrack} initialService="Exclusive license" trackTitle={exclusiveTrack} onDone={()=>openTrack(trackIndex)}/>}
        {inquiry && <InquiryForm key={panel} kind={panel!}/>}
        {panel === 'Featured Artists' && <div className="rc-card"><h3>Featured artist roster</h3><p className="rc-muted">No artist profiles have been added yet.</p><button className="rc-button primary" onClick={()=>show('Collaborate')}>Collaborate with us</button></div>}
        {panel === 'Stay connected' && <div className="rc-card"><p role="status">Email entered: <strong>{subscribed}</strong>.</p><p className="rc-muted">The mailing service has not been connected. No subscription has been created.</p></div>}
        {panel && socials.includes(panel) && <div className="rc-card"><p>The official {panel} profile has not been linked yet.</p></div>}
        {panel === 'Audio setup' && <>
          <p className="rc-notice">All catalog previews are included. You can temporarily audition a replacement file for an individual track on this device. Originals and packaged samples stay unchanged.</p>
          <div className="audio-setup-list">{tracks.map((track,i)=><article className="rc-card" key={track.id}>
            <div className="track-meta"><strong>{track.genre} · {track.title}</strong><small>{track.bpm} BPM</small><small>{localAudio[i]?.name || (source(i)?'Catalog preview configured':'No audio attached')}</small></div>
            <label className="file-picker">Replace local preview for {track.title}<input type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.opus" onChange={e=>{attachAudio(i,e.target.files?.[0]);e.target.value=''}}/></label>
            <div className="action-row">{source(i)&&<button className="rc-button" onClick={()=>void play(i)}>{player.index===i&&player.playing?'Pause':'Test preview'}</button>}
              {localAudio[i]&&<button className="rc-button" onClick={()=>removeAudio(i)}>Remove local file</button>}</div>
          </article>)}</div>
        </>}
        {cartMessage && <p className="rc-notice" role="status">{cartMessage}</p>}
      </div>
      {panel && player.index !== null && <div className="dialog-player">{renderPlayer(true)}</div>}
    </dialog>
  </div>
}
