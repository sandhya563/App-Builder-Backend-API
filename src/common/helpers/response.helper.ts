export class ResponseHelper {
  static success<T>(data: T, message = 'Success') {
    return {
      success: true,
      message,
      data,
    };
  }

  static error(message: string, statusCode = 500) {
    return {
      success: false,
      statusCode,
      message,
    };
  }
}
