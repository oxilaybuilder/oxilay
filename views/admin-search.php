<?php
/**
 * Shared admin search.
 *
 * @package Oxilay
 */

defined( 'ABSPATH' ) || exit;
?>
<input type="search" name="ox_search" value="<?php echo esc_attr( $oxilay_search ); ?>" aria-label="<?php esc_attr_e( 'Search by title', 'oxilay' ); ?>" placeholder="<?php esc_attr_e( 'Search by title', 'oxilay' ); ?>">
<button class="ox-btn" type="submit"><?php esc_html_e( 'Search', 'oxilay' ); ?></button>
