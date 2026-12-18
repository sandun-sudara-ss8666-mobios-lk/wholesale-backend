import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';

describe('template demo URL validation', () => {
  it('accepts and trims an HTTP(S) URL when creating a template', () => {
    const dto = plainToInstance(CreateTemplateDto, {
      template_code: 'DEMO',
      name: 'Demo template',
      demo_template_url: ' https://example.com/demo ',
    });

    expect(dto.demo_template_url).toBe('https://example.com/demo');
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('rejects non-HTTP(S) URLs', () => {
    const dto = plainToInstance(CreateTemplateDto, {
      template_code: 'DEMO',
      name: 'Demo template',
      demo_template_url: 'javascript:alert(1)',
    });

    expect(
      validateSync(dto).some((error) => error.property === 'demo_template_url'),
    ).toBe(true);
  });

  it('allows clearing the optional URL when updating a template', () => {
    const dto = plainToInstance(UpdateTemplateDto, {
      id: '1',
      demo_template_url: '',
    });

    expect(dto.demo_template_url).toBeNull();
    expect(validateSync(dto)).toHaveLength(0);
  });
});
