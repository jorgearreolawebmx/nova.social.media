'use strict';

// NOVA: configura aquí el WhatsApp oficial cuando tengas el número.
// Usa el formato internacional sin +, espacios ni guiones. Ejemplo: 5212281234567
const NOVA_CONFIG = {
  whatsappNumber: '',
  currency: 'MXN'
};

const plans = {
  mini: { id:'mini', name:'NOVA Mini', price:900, detail:'8 diseños estáticos · mensual', kind:'Diseño mensual' },
  activo: { id:'activo', name:'NOVA Activo', price:1500, detail:'15 diseños estáticos · mensual', kind:'Diseño mensual' },
  volumen: { id:'volumen', name:'NOVA Volumen', price:2800, detail:'30 diseños estáticos · mensual', kind:'Diseño mensual' },
  presencia: { id:'presencia', name:'NOVA Presencia', price:1499, detail:'8 diseños, textos, calendario y programación en 1 red', kind:'Administración mensual' },
  activa: { id:'activa', name:'NOVA Activa', price:2499, detail:'12 diseños, 4 historias y programación en 2 redes', kind:'Administración mensual' },
  crecimiento: { id:'crecimiento', name:'NOVA Crecimiento', price:3499, detail:'12 diseños, 8 historias, 4 reels editados y gestión en 2 redes', kind:'Administración mensual' }
};

const services = [
  {id:'post',name:'Diseño de publicación estática',detail:'Una pieza para Facebook o Instagram',price:150,unit:'diseño',category:'diseno'},
  {id:'story',name:'Diseño de historia',detail:'Formato vertical para redes',price:80,unit:'historia',category:'diseno'},
  {id:'carousel',name:'Carrusel de hasta 5 láminas',detail:'Una publicación deslizable',price:300,unit:'carrusel',category:'diseno'},
  {id:'slide',name:'Lámina adicional de carrusel',detail:'Por cada lámina extra',price:40,unit:'lámina',category:'diseno'},
  {id:'adapt',name:'Adaptación a otro formato',detail:'Ajuste de una pieza existente',price:50,unit:'adaptación',category:'diseno'},
  {id:'special',name:'Diseño publicitario especial',detail:'Composición de mayor complejidad',price:250,unit:'diseño',category:'diseno',from:true},
  {id:'reel-basico',name:'Edición básica de Reel',detail:'Con material proporcionado por el cliente',price:350,unit:'video',category:'edicion'},
  {id:'reel-subtitulos',name:'Reel con subtítulos y transiciones',detail:'Edición dinámica para redes',price:500,unit:'video',category:'edicion'},
  {id:'reel-avanzado',name:'Edición avanzada de Reel',detail:'Efectos y recursos de edición',price:800,unit:'video',category:'edicion'},
  {id:'spot-corto',name:'Spot publicitario · 15 a 30 s',detail:'Edición con material proporcionado',price:900,unit:'video',category:'edicion'},
  {id:'spot-largo',name:'Spot publicitario · 30 a 60 s',detail:'Edición con material proporcionado',price:1500,unit:'video',category:'edicion'},
  {id:'foto-basica',name:'Sesión fotográfica básica',detail:'1 hora · hasta 10 fotografías editadas',price:1500,unit:'sesión',category:'produccion',from:true},
  {id:'foto-comercial',name:'Sesión fotográfica comercial',detail:'2 horas · hasta 20 fotografías editadas',price:2500,unit:'sesión',category:'produccion',from:true},
  {id:'grabacion',name:'Grabación en locación',detail:'1 hora · clips seleccionados',price:1500,unit:'hora',category:'produccion',from:true},
  {id:'mixta',name:'Producción mixta de foto y video',detail:'Hasta 2 horas de producción',price:3000,unit:'producción',category:'produccion',from:true}
];

let selectedPlan = null;
let cart = new Map();
let activeFilter = 'all';
const money = value => '$' + Number(value).toLocaleString('es-MX');
const catalogGrid = document.getElementById('catalogGrid');
const summaryItems = document.getElementById('summaryItems');
const quoteTotal = document.getElementById('quoteTotal');
const selectedPlanEl = document.getElementById('selectedPlan');
const quotePeriod = document.getElementById('quotePeriod');
const sendQuote = document.getElementById('sendQuote');
const toast = document.getElementById('toast');

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 2300);
}

function renderCatalog() {
  const visible = services.filter(item => activeFilter === 'all' || item.category === activeFilter);
  catalogGrid.innerHTML = visible.map(item => `
    <article class="catalog-card">
      <div><h4>${item.name}</h4><small>${item.detail}</small></div>
      <div class="catalog-price">${item.from ? 'Desde ' : ''}${money(item.price)}</div>
      <button class="catalog-add" type="button" data-add="${item.id}" aria-label="Agregar ${item.name}">+</button>
    </article>`).join('');
}

function addService(id) {
  const item = services.find(service => service.id === id);
  if (!item) return;
  cart.set(id, (cart.get(id) || 0) + 1);
  renderQuote();
  showToast('Servicio agregado a tu cotización');
}

function choosePlan(id) {
  if (!plans[id]) return;
  selectedPlan = id;
  document.querySelectorAll('[data-plan]').forEach(button => {
    button.classList.toggle('selected', button.dataset.plan === id);
    if (button.classList.contains('quote-plan-option')) button.setAttribute('aria-pressed', button.dataset.plan === id ? 'true' : 'false');
  });
  renderQuote();
  showToast(`${plans[id].name} agregado a tu propuesta`);
}

function removePlan() {
  selectedPlan = null;
  document.querySelectorAll('[data-plan]').forEach(button => button.classList.remove('selected'));
  renderQuote();
}

function removeService(id) {
  cart.delete(id);
  renderQuote();
}

function renderQuote() {
  let total = 0;
  if (selectedPlan) {
    const plan = plans[selectedPlan];
    total += plan.price;
    selectedPlanEl.className = 'selected-plan active';
    selectedPlanEl.innerHTML = `<div><div class="plan-summary-name">${plan.name}</div><div class="plan-summary-sub">${plan.detail}</div></div><button class="remove-plan" type="button" aria-label="Quitar paquete">×</button>`;
    selectedPlanEl.querySelector('.remove-plan').addEventListener('click', removePlan);
  } else {
    selectedPlanEl.className = 'selected-plan';
    selectedPlanEl.innerHTML = '<span class="empty-symbol">＋</span><p>Aún no has elegido un paquete.</p>';
  }

  const entries = [];
  cart.forEach((quantity, id) => {
    const item = services.find(service => service.id === id);
    if (!item || quantity < 1) return;
    const lineTotal = item.price * quantity;
    total += lineTotal;
    entries.push({ ...item, quantity, lineTotal });
  });

  if (entries.length) {
    summaryItems.innerHTML = entries.map(item => `
      <div class="summary-line">
        <div class="summary-line-name">${item.quantity} × ${item.name}</div>
        <div class="summary-line-price">${money(item.lineTotal)}</div>
        <button class="summary-line-remove" type="button" data-remove="${item.id}" aria-label="Quitar ${item.name}">×</button>
      </div>`).join('');
  } else {
    summaryItems.innerHTML = '<p class="summary-empty">Los servicios que agregues aparecerán aquí.</p>';
  }

  quoteTotal.innerHTML = `${money(total)} <small>MXN</small>`;
  const hasItems = Boolean(selectedPlan) || cart.size > 0;
  sendQuote.disabled = !hasItems;
  quotePeriod.textContent = selectedPlan ? (plans[selectedPlan].kind + ' + servicios adicionales') : (cart.size ? 'Servicios individuales · cotización preliminar' : 'Selecciona servicios para comenzar');
  summaryItems.querySelectorAll('[data-remove]').forEach(button => button.addEventListener('click', () => removeService(button.dataset.remove)));
}

function buildQuoteMessage() {
  const lines = ['Hola, NOVA Social Media. Me gustaría solicitar esta cotización:'];
  if (selectedPlan) {
    const plan = plans[selectedPlan];
    lines.push(`• ${plan.name} (${plan.kind}): ${money(plan.price)} MXN`);
    lines.push(`  ${plan.detail}`);
  }
  cart.forEach((quantity, id) => {
    const item = services.find(service => service.id === id);
    if (item) lines.push(`• ${quantity} ${item.unit}(s) de ${item.name}: ${money(item.price * quantity)} MXN`);
  });
  const total = (selectedPlan ? plans[selectedPlan].price : 0) + [...cart.entries()].reduce((sum, [id, quantity]) => {
    const item = services.find(service => service.id === id);
    return sum + (item ? item.price * quantity : 0);
  }, 0);
  lines.push(`Total estimado: ${money(total)} MXN`);
  lines.push('Nombre del negocio:');
  lines.push('Ciudad / ubicación:');
  lines.push('Comentarios:');
  lines.push('Entiendo que fotografía y grabación presenciales, traslados y requerimientos especiales pueden cotizarse aparte.');
  return lines.join('\n');
}

function openWhatsApp(message) {
  const text = encodeURIComponent(message);
  const number = String(NOVA_CONFIG.whatsappNumber || '').replace(/\D/g, '');
  const url = number ? `https://wa.me/${number}?text=${text}` : `https://wa.me/?text=${text}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

// Event delegation for add-to-quote controls.
document.addEventListener('click', event => {
  const addButton = event.target.closest('[data-add]');
  if (addButton) addService(addButton.dataset.add);
  const planButton = event.target.closest('[data-plan]');
  if (planButton) {
    choosePlan(planButton.dataset.plan);
    if (planButton.classList.contains('plan-button')) {
      document.getElementById('cotizador').scrollIntoView({ behavior: 'smooth' });
    }
  }
});

document.querySelectorAll('[data-filter]').forEach(button => {
  button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(item => item.classList.toggle('active', item === button));
    renderCatalog();
  });
});

sendQuote.addEventListener('click', () => {
  if (sendQuote.disabled) return;
  openWhatsApp(buildQuoteMessage());
});

document.getElementById('clearQuote').addEventListener('click', () => {
  cart.clear();
  selectedPlan = null;
  document.querySelectorAll('[data-plan]').forEach(button => button.classList.remove('selected'));
  renderQuote();
  showToast('Cotización limpiada');
});

document.getElementById('year').textContent = new Date().getFullYear();

const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
menuToggle.addEventListener('click', () => {
  const open = mainNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
});
mainNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  mainNav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
}));

renderCatalog();
renderQuote();
