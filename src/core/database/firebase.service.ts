import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name);
  private app: admin.app.App;
  private _firestore: admin.firestore.Firestore;
  private _auth: admin.auth.Auth;
  private _initialized = false;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.configService
      .get<string>('FIREBASE_PRIVATE_KEY')
      ?.replace(/\\n/g, '\n');

    try {
      if (!admin.apps.length) {
        // If credentials look like placeholders, use application default credentials
        if (
          !privateKey ||
          privateKey.includes('YOUR_KEY_HERE') ||
          !clientEmail ||
          clientEmail.includes('your-')
        ) {
          this.logger.warn(
            'Firebase credentials not configured. Attempting default credentials...',
          );
          this.app = admin.initializeApp({ projectId });
        } else {
          this.app = admin.initializeApp({
            credential: admin.credential.cert({
              projectId,
              clientEmail,
              privateKey,
            }),
          });
        }
      } else {
        this.app = admin.apps[0]!;
      }

      this._firestore = this.app.firestore();
      this._auth = this.app.auth();
      this._initialized = true;
      this.logger.log('Firebase initialized successfully');
    } catch (error) {
      this.logger.error(
        `Firebase initialization failed: ${error instanceof Error ? error.message : error}`,
      );
      this.logger.warn(
        'App will start but Firebase-dependent features will not work. ' +
          'Please configure valid Firebase credentials in .env',
      );
    }
  }

  get isInitialized(): boolean {
    return this._initialized;
  }

  get firestore(): admin.firestore.Firestore {
    if (!this._initialized) {
      throw new Error(
        'Firebase is not initialized. Please configure valid credentials in .env',
      );
    }
    return this._firestore;
  }

  get auth(): admin.auth.Auth {
    if (!this._initialized) {
      throw new Error(
        'Firebase is not initialized. Please configure valid credentials in .env',
      );
    }
    return this._auth;
  }
}
