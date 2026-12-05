import { Test, TestingModule } from '@nestjs/testing';
import { DietController } from './diet.controller';
import { JwtService } from '@nestjs/jwt';
import { DietService } from './diet.service';

describe('DietController', () => {
  let controller: DietController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DietController],
      providers: [{ provide: DietService, useValue: {} }, { provide: JwtService, useValue: {} }],
    }).compile();

    controller = module.get<DietController>(DietController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
