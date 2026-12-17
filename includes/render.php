<?php
/**
 * Oxilay Render.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;

/**
 * Render a media library image with the requested dimensions.
 *
 * @param int          $id Post or template identifier.
 * @param string|array $size Attachment size.
 * @return string
 */
function oxilay_image( $id, $size = 'large' ) {
	return $id ? wp_get_attachment_image( $id, $size, false, array( 'data-part' => 'image' ) ) : '';
}

/**
 * Share attachment markup between a gallery and a single-slide carousel.
 *
 * @param string       $type Widget key.
 * @param array        $props Sanitized properties.
 * @param string|array $size Attachment size or bounds.
 * @return string
 */
function oxilay_media_collection( $type, $props, $size ) {
	$carousel = 'carousel' === $type;
	$slides   = array();
	foreach ( $props['items'] as $item ) {
		$image = oxilay_image( $item['image'], $size );
		if ( ! $image ) {
			continue;
		}
		if ( ! empty( $props['lightbox'] ) ) {
			$url   = wp_get_attachment_image_url( $item['image'], 'full' );
			$image = '<a data-oxilay-zoom href="' . esc_url( $url ) . '" aria-label="' . esc_attr( $item['caption'] ? $item['caption'] : __( 'Enlarge image', 'oxilay' ) ) . '">' . $image . '</a>';
		}
		$caption  = $item['caption'] ? '<figcaption data-part="caption">' . esc_html( $item['caption'] ) . '</figcaption>' : '';
		$slides[] = '<figure data-slide' . ( $carousel ? ' class="swiper-slide"' : '' ) . '>' . $image . $caption . '</figure>';
	}
	$count = count( $slides );
	$html  = implode( '', $slides );
	if ( ! $carousel || $count < 2 ) {
		return $html;
	}
	if ( ! ( defined( 'REST_REQUEST' ) && REST_REQUEST ) ) {
		wp_enqueue_script( 'oxilay-swiper' );
	}
	$delay = $props['autoplay'] ? max( 2, min( 60, absint( $props['interval'] ) ) ) : 0;
	$dots  = '';
	if ( $props['dots'] ) {
		for ( $i = 0; $i < $count; ++$i ) {
			/* translators: %d: image number. */
			$label = sprintf( __( 'Show slide %d', 'oxilay' ), $i + 1 );
			$dots .= '<button type="button" data-part="dot" data-goto="' . $i . '" aria-label="' . esc_attr( $label ) . '" aria-pressed="' . ( $i ? 'false' : 'true' ) . '"></button>';
		}
	}
	$play = $delay ? '<button type="button" data-play hidden>' . esc_html__( 'Play', 'oxilay' ) . '</button>' : '';
	return '<div class="oxilay-carousel" role="region" aria-label="Image carousel" data-effect="' . esc_attr( $props['effect'] ) . '" data-interval="' . $delay . '">'
		. '<div class="oxilay-slides swiper"><div class="swiper-wrapper">' . $html . '</div></div><div class="oxilay-slide-controls">'
		. '<button type="button" data-part="arrow" data-step="-1" aria-label="Previous slide">‹</button>'
		. $dots . '<output aria-live="polite">1 / ' . $count . '</output>'
		. '<button type="button" data-part="arrow" data-step="1" aria-label="Next slide">›</button>' . $play . '</div></div>';
}

/**
 * Build conventional menu items for block menus. Preserve WordPress rendering
 * for complex navigation containing search, social links or custom blocks.
 *
 * @param array $blocks Parsed navigation blocks.
 * @return string|null
 */
function oxilay_block_menu_items( $blocks ) {
	$html = '';
	foreach ( $blocks as $block ) {
		$type = $block['blockName'];
		if ( ! $type && '' === trim( $block['innerHTML'] ) ) {
			continue;
		}
		if ( ! in_array( $type, array( 'core/navigation-link', 'core/navigation-submenu' ), true ) ) {
			return null;
		}
		$attrs = $block['attrs'];
		$url   = $attrs['url'] ?? '';
		$label = $attrs['label'] ?? '';
		if ( 'post-type' === ( $attrs['kind'] ?? '' ) && ! empty( $attrs['id'] ) ) {
			$post_id = absint( $attrs['id'] );
			if ( ! is_post_publicly_viewable( $post_id ) ) {
				continue;
			}
			$url   = get_permalink( $post_id );
			$label = $label ? $label : get_the_title( $post_id );
		}
		$children = oxilay_block_menu_items( $block['innerBlocks'] );
		if ( null === $children || ! $label ) {
			return null;
		}
		$target = empty( $attrs['opensInNewTab'] ) ? '' : ' target="_blank" rel="noopener"';
		$html  .= '<li><a href="' . esc_url( $url ? $url : '#' ) . '"' . $target . '>' . esc_html( wp_strip_all_tags( $label ) ) . '</a>';
		$html  .= $children ? '<ul>' . $children . '</ul></li>' : '</li>';
	}
	return $html;
}

/**
 * Render the sanitized properties of a built-in widget.
 *
 * @param string $type Element or control type.
 * @param array  $p Widget properties.
 * @param int    $post_id Context post identifier.
 * @param array  $panels Rendered tab contents.
 * @return string
 */
function oxilay_widget_html( $type, $p, $post_id, $panels = array() ) {
	$body  = '<div data-part="body">' . nl2br( esc_html( $p['body'] ?? '' ) ) . '</div>';
	$icon  = ( $p['icon'] ?? '' ) !== '' ? '<span data-part="icon" aria-hidden="true">' . oxilay_icon_html( $p['icon'] ) . '</span>' : '';
	$size  = oxilay_image_size( $p );
	$image = oxilay_image( $p['image'] ?? 0, $size );
	$url   = esc_url( $p['url'] ?? '' );
	$rel   = trim( ( ! empty( $p['external'] ) ? 'noopener ' : '' ) . ( ! empty( $p['nofollow'] ) ? 'nofollow' : '' ) );
	$link  = 'href="' . $url . '"' . ( ! empty( $p['external'] ) ? ' target="_blank"' : '' ) . ( $rel ? ' rel="' . $rel . '"' : '' );
	switch ( $type ) {
		case 'heading':
			$tag  = $p['level'];
			$text = esc_html( $p['text'] );
			return "<$tag data-part=\"title\">" . ( $url ? '<a ' . $link . '>' . $text . '</a>' : $text ) . "</$tag>";
		case 'text':
			return '<div data-part="body">' . $p['text'] . '</div>';
		case 'button':
			$text = esc_html( $p['text'] );
			$gap  = $p['icon'] ? ' style="gap:' . absint( $p['iconGap'] ) . 'px"' : '';
			return '<a data-part="button" ' . $link . $gap . '>' . ( 'after' === $p['iconPosition'] ? $text . $icon : $icon . $text ) . '</a>';
		case 'icon':
			$label = esc_attr( $p['label'] ? $p['label'] : __( 'Icon', 'oxilay' ) );
			return $url ? '<a ' . $link . ' aria-label="' . $label . '">' . $icon . '</a>' : '<span role="img" aria-label="' . $label . '">' . $icon . '</span>';
		case 'icon-box':
		case 'image-box':
			$title = esc_html( $p['title'] );
			$media = 'icon-box' === $type ? $icon : $image;
			return '<div class="oxilay-box" data-placement="' . esc_attr( $p['placement'] ) . '">' . $media . '<div><h3 data-part="title">' . ( $url ? '<a ' . $link . '>' . $title . '</a>' : $title ) . '</h3>' . $body . '</div></div>';
		case 'image':
			if ( $p['alt'] && $p['image'] ) {
				$image = wp_get_attachment_image(
					$p['image'],
					$size,
					false,
					array(
						'data-part' => 'image',
						'alt'       => $p['alt'],
					)
				);
			}
			if ( ! $image ) {
				return '';
			}
			return '<figure>' . ( $url ? '<a ' . $link . '>' . $image . '</a>' : $image ) . ( $p['caption'] ? '<figcaption data-part="caption">' . esc_html( $p['caption'] ) . '</figcaption>' : '' ) . '</figure>';
		case 'icon-list':
		case 'social':
			$html = '';
			foreach ( $p['items'] as $item ) {
				$link = '<span data-part="icon" aria-hidden="true">' . oxilay_icon_html( $item['icon'] ) . '</span>';
				if ( 'icon-list' === $type ) {
					$link .= ' <span data-part="title">' . esc_html( $item['title'] ) . '</span>';
				}
				$target  = ! empty( $p['external'] ) ? ' target="_blank" rel="noopener"' : '';
				$href    = esc_url( $item['url'] );
				$caption = $item['title'] ? $item['title'] : __( 'Social profile', 'oxilay' );
				$html   .= '<li>' . ( $href ? '<a href="' . $href . '"' . $target . ' aria-label="' . esc_attr( $caption ) . '">' . $link . '</a>' : '<span>' . $link . '</span>' ) . '</li>';
			}
			return '<ul data-layout="' . esc_attr( $p['layout'] ?? 'horizontal' ) . '">' . $html . '</ul>';
		case 'divider':
			return $p['label'] ? '<div class="oxilay-divider"><hr data-part="line"><span data-part="label">' . esc_html( $p['label'] ) . '</span><hr data-part="line"></div>' : '<hr data-part="line">';
		case 'spacer':
			return '<div style="height:' . intval( $p['height'] ) . 'px" aria-hidden="true"></div>';
		case 'video':
			if ( ! $url ) {
				return '';
			}
			$title = esc_attr( $p['title'] ? $p['title'] : __( 'Video', 'oxilay' ) );
			$host  = strtolower( (string) wp_parse_url( $p['url'], PHP_URL_HOST ) );
			$path  = (string) wp_parse_url( $p['url'], PHP_URL_PATH );
			$embed = '';
			if ( in_array( $host, array( 'youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be' ), true ) ) {
				parse_str( (string) wp_parse_url( $p['url'], PHP_URL_QUERY ), $query );
				$video = 'youtu.be' === $host ? trim( $path, '/' ) : ( $query['v'] ?? basename( $path ) );
				if ( is_string( $video ) && preg_match( '/^[a-zA-Z0-9_-]{11}$/D', $video ) ) {
					$embed = 'https://www.youtube-nocookie.com/embed/' . $video;
				}
			} elseif ( in_array( $host, array( 'vimeo.com', 'www.vimeo.com', 'player.vimeo.com' ), true ) && ctype_digit( basename( $path ) ) ) {
				$embed = 'https://player.vimeo.com/video/' . basename( $path );
			}
			$muted = $p['autoplay'] || $p['muted'];
			if ( $embed ) {
				$args = array(
					'autoplay' => (int) $p['autoplay'],
					'loop'     => (int) $p['loop'],
				);
				if ( 'vimeo.com' === $host || 'www.vimeo.com' === $host || 'player.vimeo.com' === $host ) {
					$args['muted'] = (int) $muted;
				} else {
					$args['mute'] = (int) $muted;
					if ( $p['loop'] ) {
						$args['playlist'] = $video;
					}
				}
				$embed = add_query_arg( $args, $embed );
			}
			if ( $embed ) {
				return '<iframe allow="autoplay"  loading="lazy" title="' . $title . '" data-part="video" src="' . esc_url( $embed ) . '" allowfullscreen></iframe>';
			}
			$attrs = ( $muted ? ' muted' : '' ) . ( $p['autoplay'] ? ' autoplay playsinline' : '' ) . ( $p['loop'] ? ' loop' : '' );
			return '<video controls aria-label="' . $title . '"' . $attrs . ' preload="metadata" data-part="video" src="' . $url . '" poster="' . esc_url( wp_get_attachment_image_url( $p['poster'], $size ) ) . '"></video>';
		case 'gallery':
		case 'carousel':
			return oxilay_media_collection( $type, $p, $size );
		case 'accordion':
		case 'tabs':
			$uid    = 'oxilay-' . wp_generate_uuid4();
			$active = (int) $p['initial'] - 1;
			if ( 'tabs' === $type && ! isset( $p['items'][ $active ] ) ) {
				$active = 0;
			}
			$group  = ! empty( $p['exclusive'] ) ? ' name="' . esc_attr( $uid ) . '"' : '';
			$titles = '';
			$nested = $panels;
			$panels = '';
			foreach ( $p['items'] as $i => $item ) {
				$label   = esc_html( $item['title'] );
				$content = nl2br( esc_html( $item['body'] ) );
				if ( 'accordion' === $type ) {
					$panels .= '<details' . $group . ( $i === $active ? ' open' : '' ) . '><summary data-part="title">' . $label . '</summary><div data-part="body">' . $content . '</div></details>';
				} else {
					$tab     = $uid . '-tab-' . $i;
					$panel   = $uid . '-panel-' . $i;
					$titles .= '<button type="button" role="tab" id="' . esc_attr( $tab ) . '" aria-controls="' . esc_attr( $panel ) . '" tabindex="' . ( $i === $active ? '0' : '-1' ) . '" data-tab="' . $i . '" data-part="title" aria-selected="' . ( $i === $active ? 'true' : 'false' ) . '">' . $label . '</button>';
					$panels .= '<div role="tabpanel" id="' . esc_attr( $panel ) . '" aria-labelledby="' . esc_attr( $tab ) . '" tabindex="0" data-part="body"' . ( $i === $active ? '' : ' hidden' ) . '>' . $content . ( $nested[ $i ] ?? '' ) . '</div>';
				}
			}
			return ( $titles ? '<div role="tablist" aria-label="Tabs" aria-orientation="' . esc_attr( $p['layout'] ) . '">' . $titles . '</div>' : '' ) . $panels;
		case 'testimonial':
			$rating = absint( $p['rating'] );
			$stars  = $rating ? '<span data-part="rating" role="img" aria-label="' . $rating . ' / 5">' . str_repeat( '★', min( 5, $rating ) ) . '</span>' : '';
			return $icon . $stars . $body . '<div class="oxilay-attribution">' . $image . '<div><strong data-part="name">' . esc_html( $p['name'] ) . '</strong><span data-part="role">' . esc_html( $p['role'] ) . '</span></div></div>';
		case 'site-logo':
			return '<a href="' . esc_url( home_url( '/' ) ) . '">' . oxilay_image( get_theme_mod( 'custom_logo' ), $size ) . '</a>';
		case 'mode-toggle':
			$caption = '' !== trim( $p['label'] ) ? trim( $p['label'] ) : __( 'Dark mode', 'oxilay' );
			$label   = $p['showLabel'] ? '<span data-part="label">' . esc_html( $caption ) . '</span>' : '';
			$before  = 'Before' === $p['labelPosition'];
			$single  = 'Single icon' === $p['appearance'];
			$plain   = 'Plain switch' === $p['appearance'];
			$icons   = '';
			if ( ! $plain ) {
				foreach ( array(
					'light' => 'sun',
					'dark'  => 'moon',
				) as $mode => $symbol ) {
					$icons .= '<span data-part="icon" data-mode="' . $mode . '">' . oxilay_icon_html( $p[ $mode . 'Icon' ] ? $p[ $mode . 'Icon' ] : 'fa:solid:' . $symbol ) . '</span>';
				}
			}
			$control = $single ? $icons : '<span data-part="track" aria-hidden="true"><span data-part="thumb"></span>' . $icons . '</span>';
			return '<button type="button" role="switch" aria-checked="false" aria-label="' . esc_attr( $caption ) . '" data-oxilay-toggle="' . ( $single ? 'single' : ( $plain ? 'plain' : 'icons' ) ) . '" data-part="button">'
				. ( $before ? $label : '' ) . $control . ( $before ? '' : $label ) . '</button>';
		case 'color-mode':
			$options = '';
			foreach ( array(
				'light'   => 'sun',
				'dark'    => 'moon',
				'default' => 'circle-half-stroke',
			) as $choice => $symbol ) {
				if ( 'default' === $choice && ! $p['showDefault'] ) {
					continue;
				}
				$caption  = '' !== trim( $p[ $choice ] ) ? trim( $p[ $choice ] ) : ( 'default' === $choice ? 'Site default' : ucfirst( $choice ) );
				$selected = $p['showDefault'] ? 'default' === $choice : 'light' === $choice;
				$icon     = $p[ $choice . 'Icon' ] ? $p[ $choice . 'Icon' ] : 'fa:solid:' . $symbol;
				$options .= '<button type="button" data-part="option" data-oxilay-choice="' . $choice . '" aria-pressed="' . ( $selected ? 'true' : 'false' ) . '" aria-label="' . esc_attr( $caption ) . '"'
					. ( 'Icons only' === $p['appearance'] ? ' title="' . esc_attr( $caption ) . '"' : '' ) . '>'
					. ( 'Text only' === $p['appearance'] ? '' : '<span aria-hidden="true" data-part="icon">' . oxilay_icon_html( $icon ) . '</span>' )
					. ( 'Icons only' === $p['appearance'] ? '' : '<span data-part="label">' . esc_html( $caption ) . '</span>' ) . '</button>';
			}
			return '<div data-part="group" role="group" aria-label="' . esc_attr__( 'Color mode', 'oxilay' ) . '">' . $options . '</div>';
		case 'site-title':
			if ( ! $p['link'] ) {
				return '<span data-part="title">' . esc_html( get_bloginfo( 'name' ) ) . '</span>';
			}
			return '<a data-part="title" href="' . esc_url( home_url( '/' ) ) . '">' . esc_html( get_bloginfo( 'name' ) ) . '</a>';
		case 'navigation':
			$html = '';
			if ( $p['menu'] < 0 && 'wp_navigation' === get_post_type( -$p['menu'] ) && 'publish' === get_post_status( -$p['menu'] ) ) {
				$items = oxilay_block_menu_items( parse_blocks( get_post_field( 'post_content', -$p['menu'], 'raw' ) ) );
				if ( ! $items ) {
					$block = array(
						'blockName'    => 'core/navigation',
						'attrs'        => array( 'ref' => -$p['menu'] ),
						'innerBlocks'  => array(),
						'innerHTML'    => '',
						'innerContent' => array(),
					);
					return '<div data-part="menu">' . render_block( $block ) . '</div>';
				}
				$html = '<ul>' . $items . '</ul>';
			}
			$menu = $p['menu'] > 0 ? wp_get_nav_menu_object( $p['menu'] ) : null;
			$html = $menu ? wp_nav_menu(
				array(
					'menu'        => $menu,
					'echo'        => false,
					'container'   => false,
					'fallback_cb' => false,
				)
			) : $html;
			if ( ! $html ) {
				$html = '<ul>' . wp_list_pages(
					array(
						'title_li' => '',
						'echo'     => 0,
						'depth'    => 0,
					)
				) . '</ul>';
			}
			$toggle = '';
			if ( $p['collapse'] ) {
				$toggle = '<button type="button" data-part="toggle" aria-label="' . esc_attr( $p['menuLabel'] ? $p['menuLabel'] : __( 'Menu', 'oxilay' ) ) . '" aria-expanded="false">'
					. '<span aria-hidden="true">' . oxilay_icon_html( $p['menuIcon'] ? $p['menuIcon'] : 'fa:solid:bars' ) . '</span>'
					. '<span aria-hidden="true">' . oxilay_icon_html( $p['closeIcon'] ? $p['closeIcon'] : 'fa:solid:xmark' ) . '</span>'
					. esc_html( $p['menuLabel'] ) . '</button>';
			}
			return '<nav class="oxilay-nav" data-part="menu" data-breakpoint="' . esc_attr( $p['collapse'] ? $p['breakpoint'] : 'Never' ) . '" data-trigger="' . esc_attr( $p['trigger'] ) . '" data-transition="' . esc_attr( $p['transition'] ) . '" aria-label="Site navigation">' . $toggle . $html . '</nav>';
		case 'search':
			return '<form role="search" action="' . esc_url( home_url( '/' ) ) . '"><input data-part="input" name="s" type="search" aria-label="Search" placeholder="' . esc_attr( $p['placeholder'] ) . '"><button data-part="button">' . esc_html( $p['submit'] ? $p['submit'] : __( 'Search', 'oxilay' ) ) . '</button></form>';
		case 'post-title':
			return '<' . $p['level'] . ' data-part="title">' . ( $post_id ? esc_html( get_the_title( $post_id ) ) : '' ) . '</' . $p['level'] . '>';
		case 'featured-image':
			return $post_id ? oxilay_image( get_post_thumbnail_id( $post_id ), $size ) : '';
		case 'post-meta':
			if ( ! $post_id ) {
				return '';
			}
			$parts = array();
			if ( 'Author' !== $p['show'] ) {
				$parts[] = get_the_date( '', $post_id );
			}
			if ( 'Date' !== $p['show'] ) {
				$parts[] = get_the_author_meta( 'display_name', get_post_field( 'post_author', $post_id ) );
			}
			return '<span data-part="meta">' . esc_html( implode( ' · ', $parts ) ) . '</span>';
		case 'post-content':
			if ( ! $post_id || post_password_required( $post_id ) ) {
				return $post_id ? get_the_password_form( $post_id ) : '';
			}
			static $rendering = false;
			if ( $rendering ) {
				return '';
			}
			$rendering = true;
			try {
				return '<div data-part="body">' . apply_filters( 'the_content', get_post_field( 'post_content', $post_id ) ) . '</div>';
			} finally {
				$rendering = false;
			}
	}
	return '';
}

/**
 * Resolve media references into escaped background declarations.
 *
 * @param mixed $value Submitted value.
 * @return string
 */
function oxilay_background_css( $value ) {
	if ( strpos( $value, 'media:' ) !== 0 ) {
		return $value;
	}
	$url = wp_get_attachment_image_url( absint( substr( $value, 6 ) ), 'full' );
	return $url ? 'url("' . esc_url_raw( str_replace( array( '"', '<', '>' ), array( '%22', '%3C', '%3E' ), $url ) ) . '")' : 'none';
}

/**
 * Compile responsive widget parts and interaction states.
 *
 * @param array  $style Responsive declarations.
 * @param string $selector Scoped CSS selector.
 * @param string $type Widget type for interactive child states.
 * @return string
 */
function oxilay_block_css( $style, $selector, $type = '' ) {
	$switch = in_array( $type, array( 'mode-toggle', 'color-mode' ), true );
	$css    = '';
	foreach ( $style as $device => $parts ) {
		$rules = '';
		foreach ( $parts as $part => $states ) {
			foreach ( $states as $state => $values ) {
				$target = $selector . ( 'root' === $part ? '' : ' [data-part="' . $part . '"]' );
				if ( 'title' === $part && false !== strpos( $selector, '[data-widget="tabs"]' ) ) {
					$target = $selector . ' > [role=tablist] > [data-part="title"]';
				} elseif ( 'body' === $part && false !== strpos( $selector, '[data-widget="tabs"]' ) ) {
					$target = $selector . ' > [data-part="body"]';
				}
				if ( 'hover' === $state ) {
					$target .= $switch ? ':is(:hover,:where([data-oxilay-toggle],[data-oxilay-choice]):hover *,[data-oxilay-preview="hover"])' : ':is(:hover,[data-oxilay-preview="hover"])';
				}
				if ( 'active' === $state ) {
					$target .= ':is(:active,' . ( $switch ? '[data-oxilay-on],' : '' ) . '[aria-checked="true"],[aria-pressed="true"],[aria-selected="true"],[aria-expanded="true"],[data-oxilay-preview="active"])';
					if ( false === strpos( $selector, '[data-widget="tabs"]' ) ) {
						$target .= ',' . $selector . ' > details[open] [data-part="' . $part . '"]';
					}
				}
				if ( isset( $values['hide-device'] ) ) {
					$queries = array(
						'desktop' => '(min-width:1025px)',
						'tablet'  => '(min-width:768px) and (max-width:1024px)',
						'mobile'  => '(max-width:767px)',
					);
					if ( 'yes' === $values['hide-device'] ) {
						$css .= '@media ' . $queries[ $device ] . '{' . $target . '{display:none!important}}';
					}
					unset( $values['hide-device'] );
				}
				// The document only contains Media Library IDs, never a user-entered CSS URL.
				if ( isset( $values['background-image'] ) ) {
					$values['background-image'] = oxilay_background_css( $values['background-image'] );
				}
				$rules .= $target . '{';
				foreach ( $values as $key => $value ) {
					$rules .= "$key:$value;";
				}
				$rules .= '}';
			}
		}
		$css .= 'desktop' === $device ? $rules : '@media(max-width:' . ( 'tablet' === $device ? 1024 : 767 ) . 'px){' . $rules . '}';
	}
	return oxilay_webfont_css( $css );
}

/**
 * Resolve width mode independently at each breakpoint. Keep the full
 * background on boxed rows and respect larger explicit padding values.
 *
 * @param array $style Responsive container rules.
 * @return array
 */
function oxilay_container_widths( $style ) {
	$base = array();
	foreach ( array( 'desktop', 'tablet', 'mobile' ) as $device ) {
		if ( ! isset( $style[ $device ]['root'] ) ) {
			continue;
		}
		foreach ( $style[ $device ]['root'] as $state => $values ) {
			$merged = $values + $base;
			if ( 'normal' === $state ) {
				$base = $merged;
			}
			unset( $values['content-mode'], $values['boxed-width'], $values['custom-width'] );
			if ( 'normal' === $state && isset( $merged['content-mode'] ) ) {
				$mode                = $merged['content-mode'];
				$values['width']     = 'custom' === $mode ? ( $merged['custom-width'] ?? '80%' ) : '100%';
				$values['max-width'] = '100%';
				$boxed               = $merged['boxed-width'] ?? 'var(--oxilay-boxed-width,1140px)';
				foreach ( array( 'padding-left', 'padding-right' ) as $side ) {
					$pad             = ! empty( $merged[ $side ] ) ? $merged[ $side ] : '0px';
					$values[ $side ] = 'boxed' === $mode ? "max($pad, calc((100% - $boxed) / 2))" : $pad;
				}
			}
			$style[ $device ]['root'][ $state ] = $values;
		}
	}
	return $style;
}

/**
 * Render a widget and its nested children for one document.
 *
 * @param array      $b Element data.
 * @param int        $owner Owning document identifier.
 * @param int        $context Dynamic post identifier.
 * @param array|null $design Site settings, or null to resolve automatically.
 * @return string
 */
function oxilay_render_block( $b, $owner, $context, $design = null ) {
	$type   = $b['type'];
	$key    = absint( $owner ) . '-' . $b['id'];
	$widget = oxilay_elements_manager()->get( $type );
	if ( ! $widget ) {
		return oxilay_preview_request() || ( defined( 'REST_REQUEST' ) && REST_REQUEST )
			? '<div class="oxilay-element" data-oxilay-node="' . esc_attr( $b['id'] ) . '" data-widget="' . esc_attr( $type ) . '">Unavailable widget: ' . esc_html( $type ) . '</div>' : '';
	}
	$selector = '.oxilay-document .oxilay-element[data-oxilay-key="' . $key . '"]';
	$css      = oxilay_widget_control_css( $widget->definition()['fields'], (array) $b['props'], $selector );
	if ( 'gallery' === $type ) {
		$props   = (array) $b['props'];
		$columns = absint( $props['columns'] );
		$css    .= $selector . '{gap:' . absint( $props['gap'] ) . 'px;' . ( $columns ? 'grid-template-columns:repeat(' . $columns . ',minmax(0,1fr));' : '' ) . '}';
	}
	if ( in_array( $type, array( 'gallery', 'carousel' ), true ) ) {
		$ratio = ( (array) $b['props'] )['ratio'] ?? 'Original';
		if ( 'Original' !== $ratio ) {
			$css .= $selector . ' [data-slide] img{width:100%;aspect-ratio:' . str_replace( ':', '/', $ratio ) . ';object-fit:cover}';
		}
	}
	$style = oxilay_resolve_presets( $b['style'], $design );
	if ( 'container' === $type ) {
		$style = oxilay_container_widths( $style );
	}
	$user_css = oxilay_block_css( $style, $selector . ( 'tabs' === $type ? '[data-widget="tabs"]' : '' ), $type );
	$inner    = '';
	if ( 'container' === $type ) {
		foreach ( $b['children'] as $child ) {
			$inner .= oxilay_render_block( $child, $owner, $context, $design );
		}
	} elseif ( 'tabs' === $type ) {
		$panels = array();
		foreach ( $b['children'] ?? array() as $child ) {
			$panels[] = oxilay_render_block( $child, $owner, $context, $design );
		}
		$b['props']                   = (array) $b['props'];
		$b['props']['_oxilay_panels'] = $panels;
		$inner                        = $widget->render_instance( $b, $context );
	} else {
		$inner = $widget->render_instance( $b, $context );
	}
	$props  = (array) $b['props'];
	$effect = $props['hoverEffect'] ?? 'none';
	$motion = 'none' !== $effect ? ' data-oxilay-hover="' . esc_attr( $effect ) . '"' : '';
	if ( 'tabs' === $type ) {
		$motion .= ' data-initial="' . absint( $props['initial'] ) . '"';
	}
	return '<div' . $motion . ' data-oxilay-node="' . esc_attr( $b['id'] ) . '" data-oxilay-key="' . esc_attr( $key ) . '" data-widget="' . esc_attr( $type ) . '" class="oxilay-element ' . esc_attr( $b['className'] ) . '"' . ( $b['cssId'] ? ' id="' . esc_attr( $b['cssId'] ) . '"' : '' ) . '>' . ( $css ? '<style>' . $css . '</style>' : '' ) . ( $user_css ? '<style data-oxilay-style>' . $user_css . '</style>' : '' ) . $inner . '</div>';
}

/**
 * Render a sanitized document in the requested post context.
 *
 * @param int $id Post or template identifier.
 * @param int $context Dynamic post identifier.
 * @return string
 */
function oxilay_render_document( $id, $context = 0 ) {
	$preview = oxilay_preview_request();
	$editing = $preview && (int) $id === $preview['id'];
	$doc     = $editing ? $preview['document'] : oxilay_get_document( $id );
	if ( is_wp_error( $doc ) ) {
		return '';
	}
	$html = '';
	if ( oxilay_meta( $id, '_oxilay_location' ) ) {
		$settings = $editing ? $preview['settings'] : oxilay_page_settings( $id );
		$scope    = '.oxilay-document[data-document="' . absint( $id ) . '"]';
		$styles   = array();
		foreach ( $settings['appearance'] ?? array() as $device => $values ) {
			$styles[ $device ]['root']['normal'] = $values;
		}
		if ( ! empty( $settings['background'] ) ) {
			$styles['desktop']['root']['normal']['background-color'] = $settings['background'];
		}
		if ( ! empty( $settings['backgroundImage'] ) ) {
			$styles['desktop']['root']['normal']['background-image'] = 'media:' . absint( $settings['backgroundImage'] );
		}
		if ( 'full' === ( $settings['layout'] ?? '' ) ) {
			$styles['desktop']['root']['normal']['max-width'] = 'none';
		}
		$css  = oxilay_block_css( $styles, $scope ) . oxilay_spacing_css( $settings['spacing'] ?? array(), $scope );
		$html = $css ? '<style>' . wp_kses( $css, array() ) . '</style>' : '';
	}
	$design = $preview['design'] ?? oxilay_design_values();
	foreach ( $doc['blocks'] as $block ) {
		$html .= oxilay_render_block( $block, $id, $context, $design );
	}
	return '<div class="oxilay-document"' . ( $editing ? ' id="oxilay-root"' : '' ) . ' data-document="' . intval( $id ) . '">' . $html . '</div>';
}
