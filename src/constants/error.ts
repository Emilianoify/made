export const ERROR_MESSAGES = {
  // Auth
  UNAUTHORIZED: "No autorizado",
  INVALID_CREDENTIALS: "Email o contraseña incorrectos",
  INVALID_DATA: "Datos inválidos",
  SESSION_INVALID: "Sesión inválida",
  REFRESH_TOKEN_NOT_FOUND: "Refresh token no encontrado",
  REFRESH_TOKEN_INVALID: "Refresh token inválido o expirado",
  JWT_SECRET_NOT_SET: "JWT_SECRET environment variable is not set",

  // User
  USER_NOT_FOUND: "Usuario no encontrado",
  WRONG_PASSWORD: "Contraseña actual incorrecta",

  // Categories
  CATEGORY_NOT_FOUND: "Categoría no encontrada",
  CATEGORY_SLUG_TAKEN: "Ya existe una categoría con ese slug",

  // Products
  PRODUCT_NOT_FOUND: "Producto no encontrado",

  // Orders
  ORDER_NOT_FOUND: "Pedido no encontrado",
  STORE_CLOSED: "El local está cerrado en este momento",

  // Payment methods
  PAYMENT_METHOD_NOT_FOUND: "Método de pago no encontrado",

  // Schedule exceptions
  EXCEPTION_NOT_FOUND: "Excepción no encontrada",

  // Upload
  IMAGE_FIELD_REQUIRED: "Se requiere un archivo en el campo 'image'",
  INVALID_FILE: "Archivo inválido",
  IMAGE_NOT_FOUND_CLOUDINARY: "Imagen no encontrada en Cloudinary",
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
} as const;
