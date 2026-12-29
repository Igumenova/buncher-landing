const path = require('path');
const { DefinePlugin } = require('webpack');
const HTMLWebpackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerWebpackPlugin = require('css-minimizer-webpack-plugin');
const TerserWebpackPlugin = require('terser-webpack-plugin');
const ESLintPlugin = require('eslint-webpack-plugin');

const sourcePath = path.resolve(__dirname, 'src');
const localePaths = { ru: 'ru/', en: 'en/' };
const siteUrl = 'https://buncher.app/';
const alternateUrls = {
  'x-default': siteUrl,
  ru: `${siteUrl}${localePaths.ru}`,
  en: `${siteUrl}${localePaths.en}`,
};
const languagePages = [['en', ''], ...Object.entries(localePaths)];
const leadsEndpoints = {
  local: 'http://localhost:4001/leads',
  test: 'https://85-209-150-81.sslip.io/landing-test/leads',
  prod: 'https://85-209-150-81.sslip.io/landing/leads',
};

module.exports = (_env, argv = {}) => {
  const isProduction = argv.mode === 'production';
  const landingEnvironment = process.env.LANDING_ENV ?? (isProduction ? 'prod' : 'local');
  if (!Object.hasOwn(leadsEndpoints, landingEnvironment)) {
    throw new Error('LANDING_ENV must be local, test, or prod.');
  }

  const filename = extension => isProduction
    ? `[name].[contenthash:8].${extension}`
    : `[name].${extension}`;

  return {
    context: sourcePath,
    entry: { main: './index.js' },
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: filename('js'),
      assetModuleFilename: 'assets/[name].[contenthash:8][ext]',
      publicPath: '',
      clean: true,
    },
    resolve: {
      extensions: ['.js', '.json'],
      alias: { '@': sourcePath },
    },
    devtool: isProduction ? false : 'source-map',
    devServer: {
      static: { directory: sourcePath },
      port: 4200,
      hot: true,
      open: true,
      compress: true,
    },
    plugins: [
      new DefinePlugin({ 'process.env.LEADS_ENDPOINT': JSON.stringify(leadsEndpoints[landingEnvironment]) }),
      ...languagePages.map(([locale, route]) => new HTMLWebpackPlugin({
        template: './index.html',
        filename: `${route}index.html`,
        publicPath: '',
        inject: Boolean(route),
        templateParameters: {
          locale,
          localePaths,
          baseHref: route ? '../' : './',
          isLanguageEntry: !route,
          alternateUrls,
        },
        minify: isProduction,
      })),
      new CopyWebpackPlugin({
        patterns: [
          {
            from: path.join(sourcePath, 'img'),
            to: 'img',
            noErrorOnMissing: true,
            globOptions: { ignore: ['**/favicons/favicon.svg'] },
          },
          { from: path.join(sourcePath, 'favicon.ico'), to: 'favicon.ico' },
          { from: path.join(sourcePath, 'fonts/OFL.txt'), to: 'fonts/OFL.txt' },
          { from: path.join(sourcePath, 'robots.txt'), to: 'robots.txt' },
          { from: path.join(sourcePath, 'sitemap.xml'), to: 'sitemap.xml' },
        ],
      }),
      new MiniCssExtractPlugin({ filename: filename('css') }),
      new ESLintPlugin({ context: sourcePath, extensions: ['js'] }),
    ],
    optimization: {
      splitChunks: { chunks: 'all' },
      minimizer: [
        new CssMinimizerWebpackPlugin({
          minimizerOptions: {
            preset: ['default', {
              // Typed @property initial values must retain units, including 0%.
              convertValues: false,
            }],
          },
        }),
        new TerserWebpackPlugin({ extractComments: false }),
      ],
    },
    module: {
      rules: [
        {
          test: /\.(scss|css)$/i,
          use: [
            MiniCssExtractPlugin.loader,
            'css-loader',
            'postcss-loader',
            'sass-loader',
          ],
        },
        {
          test: /\.js$/i,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              configFile: path.resolve(__dirname, '.babelrc'),
              babelrc: false,
            },
          },
        },
        {
          test: /\.(png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf)$/i,
          type: 'asset/resource',
        },
      ],
    },
  };
};
