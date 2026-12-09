// Configuración pública de Hogui. Nada de esto es secreto: la clave "anon" de Supabase
// está pensada para el navegador y la seguridad la ponen las reglas de la base de datos.
window.HOGUI = {
  SUPABASE_URL: 'https://puddkmrglrkzuwegkaxw.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_w1NE4jzfpu1dCBXoUIEFag_HoG1LhrL',
  WHATSAPP: '593984308049',
  TERMS_VERSION: '2026-12-09',
  // Largo del código que llega al correo (Supabase → Authentication → Email → Email OTP Length).
  OTP_LEN: 8,
  SECTORES: [
    { id: 'carolina', nombre: 'La Carolina y República de El Salvador' },
    { id: 'batan', nombre: 'El Batán, Bellavista y González Suárez' }
  ],
  PROXIMAMENTE: ['Quito Tenis y El Bosque', 'El Condado y Ponceano'],
  // Precios con IVA incluido (tesis, Tabla 28). La base de datos vuelve a calcularlos.
  PLANES: {
    h4: { nombre: '4 horas', horas: 4, precio: 25, detalle: 'Departamento de 1 a 3 dormitorios', ultima: '14:00' },
    h8: { nombre: '8 horas', horas: 8, precio: 46, detalle: 'Casa grande o limpieza a fondo', ultima: '09:00' },
    mensual: { nombre: 'Plan mensual', horas: 4, precio: 99, detalle: '4 visitas de 4 horas, una por semana. $24,75 cada una', ultima: '14:00' }
  },
  // Horarios: llegada desde las 08:00, cada 30 minutos, con al menos 1 hora de anticipación (hora de Ecuador).
  PRIMERA_HORA: '08:00',
  ANTICIPACION_MIN: 60,
  // Contorno de la zona piloto [lat, lng]. Debe coincidir con pilot_sector() en la base de datos.
  ZONA: [[-0.1833,-78.49588],[-0.18548,-78.49569],[-0.1876,-78.49512],[-0.18959,-78.49419],[-0.20594,-78.48506],[-0.20735,-78.48407],[-0.20857,-78.48285],[-0.20956,-78.48144],[-0.21029,-78.47988],[-0.21073,-78.47822],[-0.21088,-78.4765],[-0.21073,-78.47478],[-0.21029,-78.47312],[-0.20956,-78.47156],[-0.20857,-78.47015],[-0.20735,-78.46893],[-0.20594,-78.46794],[-0.18884,-78.45789],[-0.18699,-78.45703],[-0.18503,-78.4565],[-0.183,-78.45632],[-0.18097,-78.4565],[-0.17901,-78.45703],[-0.17716,-78.45789],[-0.17549,-78.45905],[-0.17405,-78.46049],[-0.17289,-78.46216],[-0.17203,-78.46401],[-0.1715,-78.46597],[-0.17132,-78.468],[-0.17072,-78.4833],[-0.17091,-78.48548],[-0.17148,-78.4876],[-0.17241,-78.48959],[-0.17367,-78.49138],[-0.17522,-78.49293],[-0.17701,-78.49419],[-0.179,-78.49512],[-0.18112,-78.49569]],
  CENTROS: { carolina: [[-0.1833, -78.4833], [-0.1800, -78.4770]], batan: [[-0.1830, -78.4680], [-0.2010, -78.4765]] },
  MAPA_INICIO: [-0.1880, -78.4770],
  TAREAS: ['Cocina', 'Baños', 'Dormitorios', 'Sala y comedor', 'Pisos', 'Ventanas', 'Planchado', 'Ordenar closets'],
  VIVIENDAS: [
    { id: 'dep12', nombre: 'Departamento de 1 o 2 dormitorios', sugerido: 'h4' },
    { id: 'dep3', nombre: 'Departamento de 3 dormitorios', sugerido: 'h4' },
    { id: 'casa', nombre: 'Casa grande o de dos pisos', sugerido: 'h8' }
  ]
};
