import { Global, Module } from '@nestjs/common';
import { FirebaseService } from './database/firebase.service';

@Global()
@Module({
  providers: [FirebaseService],
  exports: [FirebaseService],
})
export class CoreModule {}
