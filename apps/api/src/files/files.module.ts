import {Global, Module} from '@nestjs/common';
import {FilesController} from './files.controller';
import {S3Service} from './s3.service';

@Global()
@Module({
  controllers: [FilesController],
  providers: [S3Service],
  exports: [S3Service],
})
export class FilesModule {}
