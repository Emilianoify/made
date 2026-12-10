export const ERROR_MESSAGES = {
  // Auth
  UNAUTHORIZED: "No autorizado",
  // Deliberately says nothing about which role is required, or that roles exist
  // at all: a 403 that explains itself tells an attacker exactly what to go and
  // steal. The operator learns the rule from the dashboard, not from an error.
  FORBIDDEN: "No tenés permiso para hacer esto",
  INVALID_CREDENTIALS: "Email o contraseña incorrectos",
  INVALID_DATA: "Datos inválidos",
  SESSION_INVALID: "Sesión inválida",
  REFRESH_TOKEN_NOT_FOUND: "Refresh token no encontrado",
  REFRESH_TOKEN_INVALID: "Refresh token inválido o expirado",
  JWT_SECRET_NOT_SET: "JWT_SECRET environment variable is not set",
  JWT_SECRET_TOO_SHORT: "JWT_SECRET must be at least 32 characters long",
  JWT_REFRESH_SECRET_NOT_SET: "JWT_REFRESH_SECRET environment variable is not set",
  JWT_REFRESH_SECRET_TOO_SHORT:
    "JWT_REFRESH_SECRET must be at least 32 characters long",
  JWT_SECRETS_IDENTICAL:
    "JWT_SECRET and JWT_REFRESH_SECRET must be different values",

  // Rate limiting
  TOO_MANY_REQUESTS: "Demasiadas solicitudes. Esperá un momento e intentá de nuevo.",
  TOO_MANY_LOGIN_ATTEMPTS:
    "Demasiados intentos de inicio de sesión. Esperá unos minutos e intentá de nuevo.",
  TOO_MANY_ORDERS:
    "Estás enviando pedidos muy seguido. Esperá unos minutos antes de intentar de nuevo.",
  TOO_MANY_UPLOADS:
    "Demasiadas subidas de imágenes. Esperá unos minutos e intentá de nuevo.",

  // User
  USER_NOT_FOUND: "Usuario no encontrado",
  WRONG_PASSWORD: "Contraseña actual incorrecta",
  PASSWORD_SAME: "La nueva contraseña debe ser distinta a la actual",

  // Categories
  CATEGORY_NOT_FOUND: "Categoría no encontrada",
  CATEGORY_SLUG_TAKEN: "Ya existe una categoría con ese slug",

  // Products
  PRODUCT_NOT_FOUND: "Producto no encontrado",

  // Orders
  ORDER_NOT_FOUND: "Pedido no encontrado",
  ORDER_CREATE_ERROR: "Error al crear el pedido",
  STORE_CLOSED: "El local está cerrado en este momento",
  ORDER_PRICE_MISMATCH:
    "Los precios cambiaron desde que armaste tu pedido. Por favor, revisá tu carrito e intentá de nuevo.",

  // Payment methods
  PAYMENT_METHOD_NOT_FOUND: "Método de pago no encontrado",

  // Schedule exceptions
  EXCEPTION_NOT_FOUND: "Excepción no encontrada",

  // Upload
  IMAGE_FIELD_REQUIRED: "Se requiere un archivo en el campo 'image'",
  INVALID_FILE: "Archivo inválido",
  IMAGE_NOT_FOUND_STORAGE: "Imagen no encontrada",
  IMAGE_NOT_DECODABLE:
    "No pudimos procesar la imagen. Verificá que sea un JPG, PNG o WebP válido.",
  IMAGE_STORAGE_FAILED:
    "No pudimos guardar la imagen. El problema es del servidor, no de tu archivo.",
  UPLOAD_INVALID_TYPE: "Tipo de archivo no permitido. Usá JPG, PNG o WebP",
  UPLOAD_FILE_TOO_LARGE: "El archivo supera el límite de 10 MB",
  UPLOAD_FAILED: "Error al subir la imagen. Intentá de nuevo.",

  // Client-side
  CONNECTION_ERROR: "Error de conexión",
  CONNECTION_ERROR_RETRY: "Error de conexión. Intentá de nuevo.",
  LOGIN_FIELDS_REQUIRED: "Ingresá email y contraseña",
  DELETE_ERROR: "Error al eliminar",
  SAVE_ERROR: "Error al guardar",
  UPDATE_ERROR: "Error al actualizar pedidos",

  // Settings / password change
  SETTINGS_FIELDS_REQUIRED: "Completá todos los campos",
  PASSWORD_TOO_SHORT: "La nueva contraseña debe tener al menos 6 caracteres",
  PASSWORDS_DO_NOT_MATCH: "Las contraseñas no coinciden",

  // Settings / appearance
  INVALID_COLOR: "Ingresá los colores en formato #rrggbb",
  SITE_NAME_REQUIRED: "Ingresá el nombre del local",
} as const;
