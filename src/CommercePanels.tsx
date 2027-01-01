import { useState } from 'react'
import { currency, genreNames, licenses, services } from './catalog'
import type { CartItem } from './catalog'
import { cartSubtotal, downloadText } from './commerce'

export function LicenseComparison() {
  return <div className="license-comparison" aria-label="License package comparison">
    {licenses.map(tier=><article className="rc-card" key={tier.id}>
      <h4>{tier.name}</h4><strong className="commerce-price">{currency(tier.price)}</strong>
      <dl className="package-info"><dt>Proposed files</dt><dd>{tier.files}</dd><dt>Intended workflow</dt><dd>{tier.use}</dd><dt>Rights</dt><dd>Non-exclusive concept; terms pending</dd></dl>
    </article>)}
  </div>
}

type Brief = { project: string; email: string; genre: string; budget: string; timeline: string; details: string }
const cleanBrief:Brief={project:'',email:'',genre:'Not sure',budget:'Open to quote',timeline:'Flexible',details:''}
export function BookingForm({initialService='Custom beat',trackTitle='',onDone}: {initialService?:string;trackTitle?:string;onDone:()=>void}) {
  const [service,setService]=useState(initialService)
  const [brief,setBrief]=useState<Brief>(cleanBrief)
  const [review,setReview]=useState(false)
  const current=services.find(s=>s.title===service)
  const update=(k:keyof Brief,value:string)=>setBrief(b=>({...b,[k]:value}))
  const content=() => ['RAWWCONNECTIONBEATZ — PROJECT BRIEF (NOT SENT)',`Service: ${service}`,trackTitle?`Beat: ${trackTitle}`:'',`Project: ${brief.project}`,`Email: ${brief.email}`,`Genre: ${brief.genre}`,`Budget range: ${brief.budget}`,`Timeline: ${brief.timeline}`,`Details: ${brief.details}`,'No booking, price, delivery date or rights are confirmed.'].filter(Boolean).join('\n')
  if(review) return <section className="rc-card">
    <h3>Review your project brief</h3>
    <p className="rc-notice" role="status">Request prepared locally. No message was sent, appointment booked or payment collected.</p>
    <dl className="request-summary">
      <dt>Service</dt><dd>{service}</dd>{trackTitle&&<><dt>Track</dt><dd>{trackTitle}</dd></>}
      <dt>Project</dt><dd>{brief.project}</dd><dt>Email</dt><dd>{brief.email}</dd><dt>Genre</dt><dd>{brief.genre}</dd><dt>Budget</dt><dd>{brief.budget}</dd><dt>Timeline</dt><dd>{brief.timeline}</dd><dt>Details</dt><dd className="whitespace-pre-wrap">{brief.details}</dd>
    </dl>
    <div className="action-row"><button className="rc-button" onClick={()=>setReview(false)}>Edit brief</button><button className="rc-button primary" onClick={()=>downloadText('RawwConnectionBeatz_Project_Brief.txt',content())}>Download brief</button><button className="rc-button" onClick={onDone}>Done</button></div>
  </section>
  return <section className="booking-stack">
    <p className="rc-muted">Describe your project for a personalized quote. Service availability, price, timeline and deliverables require producer confirmation.</p>
    {!trackTitle && <div className="service-grid">{services.map(s=><button className={`service-card ${service===s.title?'selected':''}`} key={s.id} type="button" aria-pressed={service===s.title} onClick={()=>setService(s.title)}><strong>{s.title}</strong><small>{s.description}</small><span>Request a quote</span></button>)}</div>}
    {trackTitle&&<div className="rc-card"><h3>Exclusive rights inquiry</h3><p>{trackTitle}</p><p className="rc-muted">Exclusivity, availability, previous licenses and ownership must be confirmed individually. No rights are transferred here.</p></div>}
    <form className="rc-form rc-card" onSubmit={e=>{e.preventDefault();setReview(true)}}>
      <h3>{trackTitle?'Exclusive license inquiry':service+' project brief'}</h3>
      {current&&<p className="rc-muted">{current.scope}</p>}
      <div className="field-grid">
        <label>Artist or project name<input required maxLength={120} value={brief.project} onChange={e=>update('project',e.target.value)}/></label>
        <label>Contact email<input type="email" required maxLength={254} value={brief.email} onChange={e=>update('email',e.target.value)}/></label>
        <label>Genre<select value={brief.genre} onChange={e=>update('genre',e.target.value)}>{['Not sure',...genreNames,'Other'].map(g=><option key={g}>{g}</option>)}</select></label>
        <label>Estimated budget<select value={brief.budget} onChange={e=>update('budget',e.target.value)}>{['Open to quote','Under $100','$100–$249','$250–$499','$500–$999','$1,000+'].map(b=><option key={b}>{b}</option>)}</select></label>
        <label>Preferred timeline<select value={brief.timeline} onChange={e=>update('timeline',e.target.value)}>{['Flexible','Within 1 week','1–2 weeks','2–4 weeks','More than 4 weeks'].map(b=><option key={b}>{b}</option>)}</select></label>
      </div>
      <label>Project details<textarea rows={5} required maxLength={3000} value={brief.details} onChange={e=>update('details',e.target.value)} placeholder="Creative direction, reference styles, file needs, desired outcome"/></label>
      <button className="rc-button primary" type="submit">Review project brief</button>
      <small className="rc-muted">This is a local inquiry preview. Contact information is not submitted or saved in the cart.</small>
    </form>
  </section>
}

type Contact={name:string; email:string; address:string; city:string; region:string; postal:string; country:string}
const empty:Contact={name:'',email:'',address:'',city:'',region:'',postal:'',country:'United States'}
type Receipt={id:string; items:CartItem[]; subtotal:number; contact:Contact; physical:boolean}
export function DemoCheckout({cart,onBack,onComplete}: {cart:CartItem[];onBack:()=>void;onComplete:(receipt:Receipt)=>void}) {
  const physical=cart.some(item=>item.category==='Merch')
  const digital=cart.some(item=>item.category==='Beat')
  const [contact,setContact]=useState<Contact>(empty)
  const [review,setReview]=useState(false)
  const [confirmed,setConfirmed]=useState(false)
  const update=(key:keyof Contact,value:string)=>setContact(c=>({...c,[key]:value}))
  const total=cartSubtotal(cart)
  return <section className="checkout-layout">
    <div className="checkout-steps" aria-label="Checkout progress"><span className={!review?'current':''}>1. Details</span><span className={review?'current':''}>2. Review</span><span>3. Demo receipt</span></div>
    <div className="checkout-columns">
      <div className="rc-card">
        {review ? <>
          <h3>Review test order</h3>
          <dl className="request-summary"><dt>Name</dt><dd>{contact.name}</dd><dt>Email</dt><dd>{contact.email}</dd>{physical&&<><dt>Test destination</dt><dd>{contact.address}, {contact.city}, {contact.region} {contact.postal}, {contact.country}</dd></>}</dl>
          <p className="rc-muted">Payment simulation only. No card or banking information is required. No actual fulfillment will occur.</p>
          <label className="consent-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I understand this is a demo; no money, downloads, merchandise or license rights will be exchanged.</span></label>
          <button className="rc-button primary" disabled={!confirmed} onClick={()=>onComplete({id:'RC-DEMO-'+Date.now().toString(36).toUpperCase(),items:cart.map(i=>({...i})),subtotal:total,contact:{...contact},physical})}>Simulate order</button>
          <button className="rc-button" onClick={()=>{setReview(false);setConfirmed(false)}}>Edit details</button>
        </> : <form className="rc-form" onSubmit={e=>{e.preventDefault();setReview(true);setConfirmed(false)}}>
          <h3>Test customer details</h3>
          <p className="rc-muted">Use fictional information or fill in sample details. No information is sent to a server.</p>
          <button className="rc-button" type="button" onClick={()=>setContact({name:'Demo Customer',email:'customer@example.com',address:'123 Example Street',city:'Sample City',region:'MS',postal:'00000',country:'United States'})}>Use sample details</button>
          <label>Name<input value={contact.name} onChange={e=>update('name',e.target.value)} required maxLength={120} autoComplete="off"/></label>
          <label>Email<input value={contact.email} onChange={e=>update('email',e.target.value)} required type="email" maxLength={254} autoComplete="off"/></label>
          {physical&&<fieldset className="rc-fieldset"><legend>Test shipping address</legend><label>Street address<input required value={contact.address} onChange={e=>update('address',e.target.value)} maxLength={160} autoComplete="off"/></label><div className="field-grid">
          <label>City<input required value={contact.city} onChange={e=>update('city',e.target.value)} maxLength={80} autoComplete="off"/></label><label>State / region<input required value={contact.region} onChange={e=>update('region',e.target.value)} maxLength={80} autoComplete="off"/></label><label>Postal code<input required value={contact.postal} onChange={e=>update('postal',e.target.value)} maxLength={20} autoComplete="off"/></label><label>Country<input required value={contact.country} onChange={e=>update('country',e.target.value)} maxLength={80} autoComplete="off"/></label></div></fieldset>}
          {digital&&!physical&&<p className="rc-muted">Digital products only — no shipping address needed.</p>}
          <button className="rc-button primary" type="submit">Review test order</button>
        </form>}
        <button className="rc-button" onClick={onBack}>Back to cart</button>
      </div>
      <aside className="rc-card order-summary"><h3>Draft order summary</h3>
        {cart.map(item=><div className="summary-row" key={item.key}><span>{item.name}<small>{item.variant} · Qty {item.quantity}</small></span><strong>{currency(item.price*item.quantity)}</strong></div>)}
        <div className="summary-row summary-total"><strong>Product subtotal</strong><strong>{currency(total)}</strong></div>
        <div className="summary-row"><span>Shipping</span><span>{physical?'Not calculated':'Not required'}</span></div>
        <div className="summary-row"><span>Tax</span><span>Not calculated</span></div>
        <p className="rc-muted">No final amount due is calculated. Prices and fulfillment are unapproved.</p>
      </aside>
    </div>
  </section>
}

export function DemoReceipt({receipt,onContinue,onRestore}: {receipt:Receipt;onContinue:()=>void;onRestore:()=>void}) {
  return <section className="rc-card demo-receipt"><h3>Test order completed</h3><p className="rc-notice" role="status">Simulation successful. No payment collected or order fulfilled.</p><dl className="request-summary"><dt>Reference</dt><dd>{receipt.id}</dd><dt>Items</dt><dd>{receipt.items.reduce((n,i)=>n+i.quantity,0)}</dd><dt>Draft subtotal</dt><dd>{currency(receipt.subtotal)}</dd><dt>Amount charged</dt><dd>$0.00</dd></dl>
    <div className="track-list">{receipt.items.map(i=><div className="summary-row" key={i.key}><span>{i.name}<small>{i.variant} · Qty {i.quantity}</small></span><strong>{currency(i.price*i.quantity)}</strong></div>)}</div>
    <p className="rc-muted">This is not a purchase confirmation, license, shipment or download entitlement. Actual payments and fulfillment have not been connected.</p>
    <div className="action-row"><button className="rc-button primary" onClick={onContinue}>Continue shopping</button><button className="rc-button" onClick={onRestore}>Restore test cart</button><button className="rc-button" onClick={()=>downloadText('RawwConnectionBeatz_Demo_Receipt.txt',['RAWWCONNECTIONBEATZ — DEMO RECEIPT',receipt.id,...receipt.items.map(i=>`${i.name} | ${i.variant} | Qty ${i.quantity} | ${currency(i.price*i.quantity)}`),`Draft subtotal: ${currency(receipt.subtotal)}`,'Amount charged: $0.00','Simulation only. No rights, downloads or merchandise transferred.'].join('\n'))}>Download demo receipt</button></div>
  </section>
}
export type { Receipt }
