// Simple encryption utility for sensitive data
class EncryptionUtil {
  private static readonly SECRET_KEY = 'notifysuite-secret-key-2024';

  // Simple XOR encryption (for basic obfuscation)
  public static encrypt(text: string): string {
    let result = '';
    for (let i = 0; i < text.length; i++) {
      result += String.fromCharCode(
        text.charCodeAt(i) ^ this.SECRET_KEY.charCodeAt(i % this.SECRET_KEY.length)
      );
    }
    return btoa(result); // Base64 encode
  }

  public static decrypt(encryptedText: string): string {
    try {
      const decoded = atob(encryptedText);
      let result = '';
      for (let i = 0; i < decoded.length; i++) {
        result += String.fromCharCode(
          decoded.charCodeAt(i) ^ this.SECRET_KEY.charCodeAt(i % this.SECRET_KEY.length)
        );
      }
      return result;
    } catch (error) {
      console.error('Decryption failed:', error);
      return encryptedText;
    }
  }

  // Hash sensitive data for logging
  public static hash(data: string): string {
    let hash = 0;
    if (data.length === 0) return hash.toString();
    
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return Math.abs(hash).toString(16);
  }
}

export default EncryptionUtil;
