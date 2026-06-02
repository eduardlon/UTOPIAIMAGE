export const APP_NAME = 'Utopia';

export const SYSTEM_RESTORATION_PROMPT = `Restaura esta imagen con una mejora visible y profesional. Conserva identidad, estructura facial, expresion, pose, ropa, accesorios, fondo, encuadre y composicion. No cambies ni inventes rasgos. Aumenta notablemente nitidez, definicion facial, detalle de ojos, cabello, textura natural de piel, bordes, contraste local, rango dinamico e iluminacion cinematografica. Reduce ruido, compresion, desenfoque y artefactos. El resultado debe verse como una restauracion fotografica premium, mas clara y detallada que la fuente, sin perder fidelidad.`;

export const CREATIVE_EDIT_PROMPT = `Mejora la imagen respetando la identidad principal, pose y composicion base. Aplica las instrucciones creativas del usuario de forma realista y coherente. Si el usuario pide cambiar fondo, ambiente, iluminacion o anadir elementos, hazlo sin deformar el sujeto principal ni perder la calidad fotografica.`;

export const SUBSCRIPTION_PLANS = [
  {
    id: 'free',
    name: 'Gratis',
    price: 0,
    priceFormatted: '$0 COP',
    stripePriceEnv: null,
    description: 'Para probar restauraciones puntuales.',
    features: [
      '3 generaciones de imágenes al día',
      '1 descarga al día',
      'Modelos InsForge Pro y Nano',
      'Galería privada básica',
    ],
    limits: {
      generations: 3,
      downloads: 1,
      videoEnabled: false,
    },
    actionText: 'Usar gratis',
  },
  {
    id: 'basic',
    name: 'Basic',
    price: 29900,
    priceFormatted: '$29.900 COP / mes',
    stripePriceEnv: 'VITE_STRIPE_PRICE_BASIC',
    description: 'Para restaurar lotes pequeños con más descargas.',
    features: [
      '30 generaciones de imágenes al día',
      '10 descargas al día',
      'Modelos InsForge Pro y Nano',
      'Historial privado',
    ],
    limits: {
      generations: 30,
      downloads: 10,
      videoEnabled: false,
    },
    actionText: 'Suscribirse a Basic',
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 59900,
    priceFormatted: '$59.900 COP / mes',
    stripePriceEnv: 'VITE_STRIPE_PRICE_PRO',
    description: 'Para uso frecuente de restauración y edición.',
    features: [
      'Generaciones de imágenes ilimitadas',
      'Descargas ilimitadas',
      'Modelos InsForge Pro y Nano',
      'Procesamiento prioritario',
    ],
    limits: {
      generations: 999999,
      downloads: 999999,
      videoEnabled: false,
    },
    actionText: 'Suscribirse a Pro',
    badge: 'Recomendado',
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 99900,
    priceFormatted: '$99.900 COP / mes',
    stripePriceEnv: 'VITE_STRIPE_PRICE_PREMIUM',
    description: 'Acceso ilimitado de alto rendimiento.',
    features: [
      'Generaciones de imágenes ilimitadas',
      'Descargas ilimitadas',
      'Modelos InsForge Pro y Nano',
      'Mayor prioridad de procesamiento',
    ],
    limits: {
      generations: 999999,
      downloads: 999999,
      videoEnabled: false,
    },
    actionText: 'Suscribirse a Premium',
  },
] as const;

export const AVAILABLE_MODELS = [
  {
    id: 'google/gemini-3-pro-image-preview',
    name: 'InsForge Pro Image',
    description: 'Modelo premium para restauración visible y edición de alta calidad.',
    provider: 'InsForge OpenRouter',
    type: 'image',
    isDefault: true,
  },
  {
    id: 'google/gemini-3.1-flash-image-preview',
    name: 'InsForge Nano Banana 2',
    description: 'Edición moderna con buena fidelidad y cambios más notorios.',
    provider: 'InsForge OpenRouter',
    type: 'image',
    isDefault: false,
  },
] as const;
