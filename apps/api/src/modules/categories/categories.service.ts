
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Category } from './entities/category.entity.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  async create(dto: CreateCategoryDto) {
    const existingCategory = await this.categoryRepository.findOne({
      where: [
        { name: dto.name },
        { slug: dto.slug },
      ],
    });

    if (existingCategory) {
      throw new ConflictException(
        'Ya existe una categoría con ese nombre o slug.',
      );
    }

    let parent: Category | null = null;

    if (dto.parentId) {
      parent = await this.categoryRepository.findOne({
        where: {
          id: dto.parentId,
        },
      });

      if (!parent) {
        throw new NotFoundException(
          'La categoría padre no existe.',
        );
      }

      if (!parent.isActive) {
        throw new ConflictException(
          'No se puede utilizar una categoría padre inactiva.',
        );
      }
    }

    const category = this.categoryRepository.create({
      name: dto.name,
      slug: dto.slug,
      description: dto.description ?? null,
      parent,
    });

    const savedCategory =
      await this.categoryRepository.save(category);

    return {
      id: savedCategory.id,
      name: savedCategory.name,
      slug: savedCategory.slug,
      description: savedCategory.description,
      parentId: savedCategory.parent?.id ?? null,
      isActive: savedCategory.isActive,
      createdAt: savedCategory.createdAt,
    };
  }

  async findAll() {
    const categories = await this.categoryRepository.find({
      relations: {
        parent: true,
      },
      order: {
        name: 'ASC',
      },
    });

    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      parentId: category.parent?.id ?? null,
      isActive: category.isActive,
      createdAt: category.createdAt,
    }));
  }
}
