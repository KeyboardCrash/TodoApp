# syntax=docker/dockerfile:1

# Install dependencies
FROM --platform=$BUILDPLATFORM node:24.22.3-alpine AS dependencies
WORKDIR /usr/app
COPY package*.json .npmrc ./
RUN npm ci --prefer-offline --no-audit --no-fund

# Build the static bundle
FROM --platform=$BUILDPLATFORM dependencies AS build
COPY . .
RUN npm run build

# Production: nginx static server
FROM nginx:1.30.7-alpine AS final

COPY --from=build /usr/app/build /var/www/todoapp
COPY nginx/base /etc/nginx/base
COPY nginx/conf.d/routes/todoapp.keyboardcrash.com.conf /etc/nginx/conf.d/routes/todoapp.keyboardcrash.com.conf
COPY nginx/conf.d/nginx.conf /etc/nginx/nginx.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
