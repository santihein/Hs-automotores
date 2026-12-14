import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, CarFront, Check, ChevronDown, ChevronLeft, ChevronRight, Fuel, Gauge, MapPin, Menu, MessageCircle, Search, Settings2, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { isSupabaseConfigured, supabase, type Vehicle } from './supabase';

const WA = (import.meta.env.VITE_WHATSAPP_NUMBER || '5493434150719').replace(/\D/g, '');
const ZONE = import.meta.env.VITE_CONTACT_ZONE || 'Paraná, Entre Ríos';
const waLink = (message: string) => `https://wa.me/${WA}?text=${encodeURIComponent(message)}`;
const money = (n: number | null) => n == null ? 'Consultar precio' : n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [search, setSearch] = useState('');
  const [make, setMake] = useState('Todas las marcas');
  const [maxPrice, setMaxPrice] = useState('');
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'request-reset' | 'reset-password'>('login');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [draft, setDraft] = useState<any>({ make: '', model: '', year: new Date().getFullYear(), price: '', mileage: '', fuel: '', transmission: '', description: '', location: ZONE, status: 'available', featured: false });
  const [photoFiles, setPhotoFiles] = useState<FileList | null>(null);
  const [lead, setLead] = useState({ name: '', phone: '', vehicle: '', message: '' });
  const [leadStatus, setLeadStatus] = useState('');

  async function loadVehicles() {
    if (!supabase) { setVehicles([]); setLoading(false); return; }
    const result = await supabase.from('vehicles').select('*').neq('status', 'sold').order('featured', { ascending: false }).order('created_at', { ascending: false });
    if (!result.error) {
      setVehicles(result.data as Vehicle[]);
      setCatalogError(false);
      setLoading(false);
      return;
    }

    // Fallback: avoid optional filters/order columns blocking the public catalog.
    const fallback = await supabase.from('vehicles').select('*');
    if (fallback.error) {
      console.warn('[HS Automotores] Public catalog query failed after fallback.');
      setVehicles([]);
      setCatalogError(true);
    } else {
      const visible = (fallback.data as Vehicle[]).filter(v => v.status !== 'sold');
      visible.sort((a, b) => Number(b.featured) - Number(a.featured) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
      setVehicles(visible);
      setCatalogError(false);
    }
    setLoading(false);
  }
  useEffect(() => {
    loadVehicles();
    if (new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery') {
      setAdminOpen(true);
      setAuthMode('reset-password');
    }
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') {
        setAdminOpen(true);
        setAuthMode('reset-password');
        setAuthNotice('');
        setLoginError('');
      }
    });
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => listener.subscription.unsubscribe();
  }, []);

  const makes = useMemo(() => ['Todas las marcas', ...Array.from(new Set(vehicles.map(v => v.make))).sort()], [vehicles]);
  const filtered = vehicles.filter(v => {
    const q = search.toLowerCase();
    const matches = `${v.make} ${v.model} ${v.year}`.toLowerCase().includes(q);
    const price = !maxPrice || v.price == null || v.price <= Number(maxPrice);
    return matches && (make === 'Todas las marcas' || v.make === make) && price;
  });

  async function login(e: FormEvent) {
    e.preventDefault(); setLoginError('');
    if (!supabase) { setLoginError('Primero configurá Supabase siguiendo el README.'); return; }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setLoginError('No se pudo iniciar sesión. Revisá tus datos.');
  }
  async function requestPasswordReset(e: FormEvent) {
    e.preventDefault(); setLoginError(''); setAuthNotice('');
    if (!supabase) { setLoginError('Primero configurá Supabase siguiendo el README.'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) setLoginError('No se pudo enviar el enlace. Revisá el correo e intentá de nuevo.');
    else { setAuthMode('login'); setAuthNotice('Si el correo está registrado, te va a llegar un enlace para cambiar la contraseña.'); }
  }
  async function updateRecoveredPassword(e: FormEvent) {
    e.preventDefault(); setLoginError(''); setAuthNotice('');
    if (!supabase) { setLoginError('Primero configurá Supabase siguiendo el README.'); return; }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      const message = error.message.toLowerCase();
      if (error.code === 'weak_password' || message.includes('weak password') || message.includes('password should')) {
        setLoginError('La contraseña no cumple los requisitos de Supabase. Probá con una más larga y difícil de adivinar (mínimo 8 caracteres).');
      } else if (['session_not_found', 'otp_expired', 'invalid_token'].includes(error.code || '') || /session|token|expired|otp/.test(message)) {
        setLoginError('El enlace venció o ya se usó. Volvé al inicio de sesión, elegí “Olvidé mi contraseña” y pedí un enlace nuevo.');
      } else {
        setLoginError(`No se pudo guardar la contraseña. Detalle: ${error.message}`);
      }
    } else { setPassword(''); setAuthMode('login'); setAuthNotice('Contraseña actualizada. Ya podés administrar el catálogo.'); }
  }
  async function saveVehicle(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !session) return;
    setSaving(true);
    try {
      let photos = editing?.photos || [];
      if (photoFiles?.length) {
        for (const file of Array.from(photoFiles)) {
          const safeName = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '-')}`;
          const { error: upErr } = await supabase.storage.from('vehicle-photos').upload(safeName, file);
          if (upErr) throw upErr;
          const { data } = supabase.storage.from('vehicle-photos').getPublicUrl(safeName);
          photos = [...photos, data.publicUrl];
        }
      }
      const record = { ...draft, year: Number(draft.year), price: draft.price === '' ? null : Number(draft.price), mileage: draft.mileage === '' ? null : Number(draft.mileage), photos };
      const result = editing
        ? await supabase.from('vehicles').update(record).eq('id', editing.id)
        : await supabase.from('vehicles').insert(record);
      if (result.error) throw result.error;
      setEditing(null); setPhotoFiles(null);
      setDraft({ make: '', model: '', year: new Date().getFullYear(), price: '', mileage: '', fuel: '', transmission: '', description: '', location: ZONE, status: 'available', featured: false });
      await loadVehicles();
    } catch (err: any) { alert(err.message || 'No se pudo guardar el vehículo.'); }
    finally { setSaving(false); }
  }
  function startEdit(v: Vehicle) {
    setEditing(v); setDraft({ ...v, price: v.price ?? '', mileage: v.mileage ?? '' });
  }
  async function deleteVehicle(id: string) {
    if (!supabase || !confirm('¿Eliminar este vehículo del catálogo?')) return;
    const { error } = await supabase.from('vehicles').delete().eq('id', id);
    if (error) alert(error.message); else loadVehicles();
  }
  async function submitLead(e: FormEvent) {
    e.preventDefault(); setLeadStatus('');
    if (!lead.name.trim() || !lead.phone.trim()) { setLeadStatus('Completá tu nombre y teléfono.'); return; }
    if (supabase) {
      const { error } = await supabase.from('leads').insert({ ...lead });
      if (error) { setLeadStatus('No se pudo enviar. Escribinos directamente por WhatsApp.'); return; }
      setLeadStatus('¡Consulta enviada! Nos pondremos en contacto.');
      setLead({ name: '', phone: '', vehicle: '', message: '' });
    } else {
      window.open(waLink(`Hola, soy ${lead.name}. Mi teléfono es ${lead.phone}. ${lead.vehicle ? `Me interesa: ${lead.vehicle}. ` : ''}${lead.message}`), '_blank');
      setLeadStatus('Se abrió WhatsApp para enviar tu consulta.');
    }
  }

  return <div>
    <header className="header">
      <a className="brand" href="#inicio"><span className="brand-mark">HS</span><span>HS <b>AUTOMOTORES</b><small>PARANÁ · ENTRE RÍOS</small></span></a>
      <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Abrir menú"><Menu /></button>
      <nav className={menuOpen ? 'nav open' : 'nav'}>
        <a href="#inicio" onClick={() => setMenuOpen(false)}>Inicio</a><a href="#catalogo" onClick={() => setMenuOpen(false)}>Catálogo</a><a href="#nosotros" onClick={() => setMenuOpen(false)}>Nosotros</a><a href="#contacto" onClick={() => setMenuOpen(false)}>Contacto</a>
        <a className="nav-cta" href={waLink('Hola, quisiera recibir información sobre los vehículos de HS Automotores.')} target="_blank" rel="noreferrer"><MessageCircle size={16}/> Consultanos</a>
      </nav>
    </header>

    <main>
      <section className="hero" id="inicio">
        <div className="hero-bg"></div>
        <div className="hero-content">
          <div className="eyebrow"><span></span> TU PRÓXIMO VEHÍCULO EMPIEZA ACÁ</div>
          <h1>Encontrá el auto<br/>que <em>va con vos.</em></h1>
          <p>Te acompañamos para que elegir tu próximo vehículo sea una experiencia simple y segura.</p>
          <div className="hero-actions"><a className="btn-primary" href="#catalogo">Ver vehículos <ArrowRight size={18}/></a><a className="btn-ghost" href={waLink('Hola, quiero hacer una consulta.')} target="_blank" rel="noreferrer">Hablar por WhatsApp <ArrowUpRight size={17}/></a></div>
          <div className="hero-location"><MapPin size={15}/> Paraná, Entre Ríos</div>
        </div>
        <div className="hero-stamp"><span>HS</span><small>AUTOMOTORES</small></div>
      </section>

      <section className="trust-strip"><div><ShieldCheck/><span><b>Atención personalizada</b><small>Te ayudamos en cada paso</small></span></div><div><CarFront/><span><b>Opciones seleccionadas</b><small>Conocé nuestro catálogo</small></span></div><div><MapPin/><span><b>Estamos en Paraná</b><small>Entre Ríos, Argentina</small></span></div></section>

      <section className="catalog section" id="catalogo">
        <div className="section-heading"><div><div className="eyebrow dark"><span></span> STOCK DISPONIBLE</div><h2>Encontrá tu <em>próximo auto.</em></h2><p>Explorá los vehículos publicados y consultanos por el que te interese.</p></div><div className="stock-count"><strong>{vehicles.length.toString().padStart(2, '0')}</strong><span>vehículos<br/>publicados</span></div></div>
        <div className="filters"><div className="searchbox"><Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por marca, modelo o año"/></div><div className="selectbox"><SlidersHorizontal size={17}/><select value={make} onChange={e => setMake(e.target.value)}>{makes.map(m => <option key={m}>{m}</option>)}</select><ChevronDown size={15}/></div><div className="selectbox"><span className="currency">$</span><select value={maxPrice} onChange={e => setMaxPrice(e.target.value)}><option value="">Cualquier precio</option><option value="10000000">Hasta $10.000.000</option><option value="20000000">Hasta $20.000.000</option><option value="30000000">Hasta $30.000.000</option><option value="50000000">Hasta $50.000.000</option></select><ChevronDown size={15}/></div></div>
        {!isSupabaseConfigured && <div className="setup-note"><Settings2 size={18}/><span>El catálogo está listo para conectarse. Configurá la base de datos y cargá tus vehículos desde el panel privado.</span></div>}
        {loading ? <div className="empty"><div className="loader"></div><p>Cargando catálogo...</p></div> : catalogError ? <div className="empty"><h3>No se pudo cargar el catálogo</h3><p>Revisá tu conexión e intentá nuevamente.</p><button className="btn-primary small" onClick={() => { setLoading(true); loadVehicles(); }}>Reintentar</button></div> : filtered.length ? <div className="vehicle-grid">{filtered.map(v => <article className="vehicle-card" key={v.id} onClick={() => { setSelected(v); setSelectedPhotoIndex(0); }}><div className="vehicle-photo">{v.photos?.[0] ? <img src={v.photos[0]} alt={`${v.make} ${v.model}`}/> : <div className="photo-placeholder"><CarFront size={54}/><span>HS AUTOMOTORES</span></div>}{v.featured && <span className="featured">DESTACADO</span>}<span className="year-tag">{v.year}</span></div><div className="vehicle-info"><div className="vehicle-make">{v.make}</div><h3>{v.model}</h3><div className="vehicle-meta">{v.mileage != null && <span><Gauge size={14}/>{v.mileage.toLocaleString('es-AR')} km</span>}{v.fuel && <span><Fuel size={14}/>{v.fuel}</span>}</div><div className="vehicle-bottom"><strong>{money(v.price)}</strong><button aria-label="Ver vehículo"><ArrowUpRight size={19}/></button></div></div></article>)}</div> : <div className="empty"><div className="empty-icon"><CarFront size={34}/></div><h3>{vehicles.length ? 'No encontramos coincidencias' : 'Próximamente, nuevos vehículos'}</h3><p>{vehicles.length ? 'Probá cambiar los filtros de búsqueda.' : 'Estamos preparando el catálogo. Mientras tanto, escribinos y contanos qué vehículo estás buscando.'}</p><a className="btn-primary small" href={waLink('Hola, estoy buscando un vehículo. ¿Me pueden asesorar?')} target="_blank" rel="noreferrer">Consultar por WhatsApp <ArrowRight size={16}/></a></div>}
      </section>

      <section className="about section" id="nosotros"><div className="about-visual"><div className="about-panel"><span className="big-hs">HS</span><span className="panel-caption">AUTOMOTORES</span><div className="panel-line"></div><small>PARANÁ · ENTRE RÍOS</small></div><div className="about-tag"><Check size={17}/> Atención cercana</div></div><div className="about-copy"><div className="eyebrow dark"><span></span> CONOCÉ HS AUTOMOTORES</div><h2>Más que elegir un auto,<br/><em>elegís confianza.</em></h2><p>En HS Automotores queremos ayudarte a encontrar el vehículo indicado para vos. Trabajamos con atención personalizada y estamos disponibles para responder tus consultas.</p><div className="about-points"><div><span>01</span><p><b>Trato directo</b><small>Hablás con nosotros, sin vueltas.</small></p></div><div><span>02</span><p><b>Información clara</b><small>Consultá por detalles y disponibilidad.</small></p></div><div><span>03</span><p><b>En Paraná</b><small>Coordinamos para que conozcas el vehículo.</small></p></div></div><a className="text-link" href="#contacto">Conocé cómo contactarnos <ArrowRight size={17}/></a></div></section>

      <section className="contact section" id="contacto"><div className="contact-copy"><div className="eyebrow"><span></span> ESTAMOS PARA AYUDARTE</div><h2>¿Tenés un vehículo<br/>en mente?</h2><p>Contanos qué estás buscando o consultanos por alguno de nuestros vehículos. Te respondemos a la brevedad.</p><div className="contact-detail"><MapPin/><span><b>Zona</b><small>{ZONE}</small></span></div><a className="btn-primary" href={waLink('Hola, quisiera hacer una consulta a HS Automotores.')} target="_blank" rel="noreferrer"><MessageCircle size={18}/> Escribinos por WhatsApp</a></div><form className="contact-form" onSubmit={submitLead}><h3>Dejanos tu consulta</h3><p>Completá tus datos y nos ponemos en contacto.</p><label>Nombre y apellido<input required value={lead.name} onChange={e => setLead({...lead, name:e.target.value})} placeholder="Tu nombre"/></label><label>Teléfono / WhatsApp<input required value={lead.phone} onChange={e => setLead({...lead, phone:e.target.value})} placeholder="Tu número de contacto"/></label><label>Vehículo de interés <input value={lead.vehicle} onChange={e => setLead({...lead, vehicle:e.target.value})} placeholder="Ej. Toyota Corolla 2018 (opcional)"/></label><label>Mensaje<textarea rows={3} value={lead.message} onChange={e => setLead({...lead, message:e.target.value})} placeholder="¿Qué te gustaría consultar?"/></label><button className="btn-primary form-submit" type="submit">Enviar consulta <ArrowRight size={17}/></button>{leadStatus && <small className="form-status">{leadStatus}</small>}</form></section>
    </main>

    <footer><a className="brand footer-brand" href="#inicio"><span className="brand-mark">HS</span><span>HS <b>AUTOMOTORES</b><small>PARANÁ · ENTRE RÍOS</small></span></a><span className="footer-copy">© {new Date().getFullYear()} HS Automotores. Todos los derechos reservados.</span><a className="footer-copy" href="https://commons.wikimedia.org/wiki/File:2022_Fiat_Cronos_1.3_GSE_Drive.jpg" target="_blank" rel="noreferrer">Foto: Maxi-Napo-99 · CC BY 4.0 (recortada)</a><div className="footer-links"><a href="#catalogo">Catálogo</a><a href="#contacto">Contacto</a><button onClick={() => setAdminOpen(true)}>Acceso administrador</button></div></footer>

    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><div className="vehicle-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)}><X/></button><div className="modal-image">
        <div className="modal-main-image">
          {selected.photos?.[selectedPhotoIndex] ? <img src={selected.photos[selectedPhotoIndex]} alt={`${selected.make} ${selected.model} · foto ${selectedPhotoIndex + 1}`}/> : <div className="photo-placeholder"><CarFront size={60}/></div>}
          {(selected.photos?.length || 0) > 1 && <>
            <button className="gallery-arrow gallery-prev" aria-label="Foto anterior" onClick={() => setSelectedPhotoIndex(i => (i + selected.photos.length - 1) % selected.photos.length)}><ChevronLeft size={20}/></button>
            <button className="gallery-arrow gallery-next" aria-label="Foto siguiente" onClick={() => setSelectedPhotoIndex(i => (i + 1) % selected.photos.length)}><ChevronRight size={20}/></button>
            <span className="gallery-count">{selectedPhotoIndex + 1} / {selected.photos.length}</span>
          </>}
        </div>
        {(selected.photos?.length || 0) > 1 && <div className="gallery-thumbnails" aria-label="Todas las fotos del vehículo">
          {selected.photos.map((photo, index) => <button key={photo + index} className={index === selectedPhotoIndex ? 'active' : ''} aria-label={`Ver foto ${index + 1}`} aria-pressed={index === selectedPhotoIndex} onClick={() => setSelectedPhotoIndex(index)}><img src={photo} alt=""/></button>)}
        </div>}
      </div><div className="modal-content"><div className="eyebrow dark"><span></span> {selected.year} · {selected.make}</div><h2>{selected.model}</h2><strong className="modal-price">{money(selected.price)}</strong><div className="modal-specs">{selected.mileage != null && <span><Gauge/>{selected.mileage.toLocaleString('es-AR')} km</span>}{selected.fuel && <span><Fuel/>{selected.fuel}</span>}{selected.transmission && <span><Settings2/>{selected.transmission}</span>}{selected.location && <span><MapPin/>{selected.location}</span>}</div>{selected.description && <p>{selected.description}</p>}<a className="btn-primary" href={waLink(`Hola, estoy interesado/a en el ${selected.make} ${selected.model} ${selected.year}. ¿Me pueden brindar más información?`)} target="_blank" rel="noreferrer"><MessageCircle size={18}/> Consultar por este vehículo</a></div></div></div>}

    {adminOpen && <div className="modal-backdrop admin-backdrop" onClick={() => setAdminOpen(false)}><div className="admin-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setAdminOpen(false)}><X/></button><div className="eyebrow dark"><span></span> PANEL PRIVADO</div><h2>Administrar catálogo</h2>{!session ? <form className="admin-login" onSubmit={login}><p>Ingresá con tu cuenta autorizada.</p><label>Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)}/></label><label>Contraseña<input type="password" required value={password} onChange={e => setPassword(e.target.value)}/></label>{loginError && <small className="error">{loginError}</small>}<button className="btn-primary" type="submit">Iniciar sesión</button><button type="button" className="outline-btn" onClick={() => { setAuthMode('request-reset'); setLoginError(''); setAuthNotice(''); }}>Olvidé mi contraseña</button>{authNotice && <small className="form-status">{authNotice}</small>}{!isSupabaseConfigured && <small>La conexión segura se activa al configurar Supabase.</small>}</form> : <><div className="admin-top"><p>Sesión iniciada. Administrá los vehículos publicados.</p><button className="outline-btn" onClick={() => supabase?.auth.signOut()}>Cerrar sesión</button></div><form className="vehicle-editor" onSubmit={saveVehicle}><h3>{editing ? 'Editar vehículo' : 'Agregar vehículo'}</h3><div className="editor-grid"><label>Marca<input required value={draft.make} onChange={e => setDraft({...draft,make:e.target.value})}/></label><label>Modelo<input required value={draft.model} onChange={e => setDraft({...draft,model:e.target.value})}/></label><label>Año<input type="number" required value={draft.year} onChange={e => setDraft({...draft,year:e.target.value})}/></label><label>Precio (ARS)<input type="number" value={draft.price} onChange={e => setDraft({...draft,price:e.target.value})} placeholder="Opcional"/></label><label>Kilometraje<input type="number" value={draft.mileage} onChange={e => setDraft({...draft,mileage:e.target.value})} placeholder="Opcional"/></label><label>Combustible<input value={draft.fuel || ''} onChange={e => setDraft({...draft,fuel:e.target.value})}/></label><label>Transmisión<input value={draft.transmission || ''} onChange={e => setDraft({...draft,transmission:e.target.value})}/></label><label>Ubicación<input value={draft.location || ''} onChange={e => setDraft({...draft,location:e.target.value})}/></label></div><label>Descripción<textarea rows={3} value={draft.description || ''} onChange={e => setDraft({...draft,description:e.target.value})}/></label><label>Fotos (podés seleccionar varias)<input type="file" accept="image/*" multiple onChange={e => setPhotoFiles(e.target.files)}/></label><label>Estado<select value={draft.status} onChange={e => setDraft({...draft,status:e.target.value})}><option value="available">Disponible</option><option value="reserved">Reservado</option><option value="sold">Vendido (ocultar del catálogo)</option></select></label><label className="check-label"><input type="checkbox" checked={!!draft.featured} onChange={e => setDraft({...draft,featured:e.target.checked})}/> Destacar publicación</label><div className="editor-actions"><button className="btn-primary" disabled={saving}>{saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Publicar vehículo'}</button>{editing && <button type="button" className="outline-btn" onClick={() => {setEditing(null);setDraft({make:'',model:'',year:new Date().getFullYear(),price:'',mileage:'',fuel:'',transmission:'',description:'',location:ZONE,status:'available',featured:false})}}>Cancelar edición</button>}</div></form><div className="admin-list"><h3>Vehículos cargados</h3>{vehicles.map(v => <div className="admin-row" key={v.id}><span><b>{v.make} {v.model}</b><small>{v.year} · {money(v.price)}</small></span><div><button onClick={() => startEdit(v)}>Editar</button><button className="delete-btn" onClick={() => deleteVehicle(v.id)}>Eliminar</button></div></div>)}</div></>}</div></div>}
    {adminOpen && authMode === 'request-reset' && <div className="modal-backdrop admin-backdrop" onClick={() => setAdminOpen(false)}><div className="admin-modal" onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => { setAuthMode('login'); setLoginError(''); }}><X/></button><div className="eyebrow dark"><span></span> RECUPERAR ACCESO</div><h2>Restablecer contraseña</h2><form className="admin-login" onSubmit={requestPasswordReset}><p>Te enviaremos un enlace a tu correo para elegir una contraseña nueva.</p><label>Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)}/></label>{loginError && <small className="error">{loginError}</small>}<button className="btn-primary" type="submit">Enviar enlace</button><button type="button" className="outline-btn" onClick={() => { setAuthMode('login'); setLoginError(''); }}>Volver al inicio de sesión</button></form></div></div>}
    {adminOpen && authMode === 'reset-password' && <div className="modal-backdrop admin-backdrop" onClick={() => { setAuthMode('login'); setLoginError(''); }}><div className="admin-modal" onClick={e => e.stopPropagation()}><button type="button" className="modal-close" onClick={() => { setAuthMode('login'); setLoginError(''); }}><X/></button><div className="eyebrow dark"><span></span> RECUPERAR ACCESO</div><h2>Elegí una contraseña nueva</h2><form className="admin-login" onSubmit={updateRecoveredPassword}><p>Usá al menos 8 caracteres. No la compartas por el chat.</p><label>Nueva contraseña<input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)}/></label>{loginError && <small className="error">{loginError}</small>}<button className="btn-primary" type="submit">Guardar contraseña</button></form></div></div>}
  </div>;
}
export default App;

