import { PartialType } from '@nestjs/mapped-types';
import { SaveLibraryItemDto } from './save-library-item.dto';

export class UpdateLibraryItemDto extends PartialType(SaveLibraryItemDto) {}
