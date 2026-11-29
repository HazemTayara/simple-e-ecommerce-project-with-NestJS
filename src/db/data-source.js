"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dataSourceOptions = void 0;
const browser_1 = require("typeorm/browser");
exports.dataSourceOptions = {
    type: 'postgres',
    host: 'localhost',
    port: 5432,
    username: 'postgres',
    password: 'pass12345',
    database: 'bazarapi',
    entities: [],
    migrations: [],
    logging: false,
    synchronize: false
};
const dataSource = new browser_1.DataSource(exports.dataSourceOptions);
exports.default = dataSource;
//# sourceMappingURL=data-source.js.map