import {Global, Module} from '@nestjs/common';
import {FilesController} from './files.controller';
import {LocalStorageController} from './local-storage.controller';
import {StorageService} from './storage';
import {createStorage} from './storage.factory';

@Global()
@Module({
  controllers: [FilesController, LocalStorageController],
  providers: [{provide: StorageService, useFactory: createStorage}],
  exports: [StorageService],
})
export class FilesModule {}
