import { Controller, Get, Render } from '@nestjs/common';

@Controller()
export class ViewController {
  @Get(['/', '*'])
  @Render('index')
  async render(): Promise<{ __platform__: string }> {
    // 自建部署不再有平台注入的运行时数据，保留字段以兼容模板占位符
    return {
      __platform__: JSON.stringify({}),
    };
  }
}
