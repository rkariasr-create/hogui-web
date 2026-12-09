// Configuración pública de Hogui. Nada de esto es secreto: la clave "anon" de Supabase
// está pensada para el navegador y la seguridad la ponen las reglas de la base de datos.
window.HOGUI = {
  SUPABASE_URL: 'https://puddkmrglrkzuwegkaxw.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_w1NE4jzfpu1dCBXoUIEFag_HoG1LhrL',
  WHATSAPP: '593984308049',
  TERMS_VERSION: '2026-12-09',
  SECTORES: [
    { id: 'carolina', nombre: 'La Carolina y República de El Salvador' },
    { id: 'batan', nombre: 'El Batán, Bellavista y González Suárez' }
  ],
  PROXIMAMENTE: ['Quito Tenis y El Bosque', 'El Condado y Ponceano'],
  // Precios con IVA incluido (tesis, Tabla 28). La base de datos vuelve a calcularlos.
  PLANES: {
    h4: { nombre: '4 horas', horas: 4, precio: 25, detalle: 'Precio de lanzamiento' },
    h8: { nombre: '8 horas', horas: 8, precio: 46, detalle: 'Jornada completa' },
    mensual: { nombre: 'Plan mensual', horas: 4, precio: 99, detalle: '4 visitas de 4 horas, una por semana' }
  },
  HORAS_INICIO: ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'],
  TAREAS: ['Cocina', 'Baños', 'Dormitorios', 'Sala y comedor', 'Pisos', 'Ventanas', 'Planchado', 'Ordenar closets'],
  VIVIENDAS: [
    { id: 'dep12', nombre: 'Departamento de 1 o 2 dormitorios', sugerido: 'h4' },
    { id: 'dep3', nombre: 'Departamento de 3 dormitorios', sugerido: 'h4' },
    { id: 'casa', nombre: 'Casa grande o de dos pisos', sugerido: 'h8' }
  ]
};
